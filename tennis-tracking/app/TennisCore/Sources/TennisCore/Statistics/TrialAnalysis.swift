import Foundation

public enum TrialAnalysis {
    /// Gathers the blocks of every trial, sorted by trial id. A block played again counts only the last time.
    public static func tallies(_ sessions: [TrialSession]) -> [TrialTally] {
        struct Played { let block: BlockRecord; let session: TrialSession; let order: Int }
        var last: [String: Played] = [:]
        var order = 0
        // Later wins, and video clocks of two sessions cannot be compared, so the start of the session decides.
        for session in sessions.sorted(by: { ($0.info.startedAt, $0.info.sessionID) < ($1.info.startedAt, $1.info.sessionID) }) {
            for block in session.blocks where block.trialID != nil && (block.arm == "old" || block.arm == "new") {
                last[block.blockID] = Played(block: block, session: session, order: order)
                order += 1
            }
        }
        let trials = Dictionary(grouping: last.values) { $0.block.trialID ?? "" }
        return trials.map { trialID, played in
            var tally = TrialTally(trialID: trialID, plannedBlocks: played.compactMap(\.block.plannedBlocks).max() ?? 0,
                                   playedBlocks: played.count, finished: [], unrecorded: [:])
            for item in played.sorted(by: { $0.order < $1.order }) {
                let inside = Set(item.session.strokes.filter { stroke in
                    stroke.tVideo.map { $0 >= item.block.startT && $0 <= item.block.endT } ?? false
                }.map(\.eventID))
                let rows = item.session.rows.filter { inside.contains($0.eventID) }
                let missing = rows.filter { $0.outcome == nil }.map(\.eventID)
                let clear = rows.compactMap { $0.outcome?.isMiss }
                guard missing.isEmpty else {
                    tally.unrecorded[item.session.info.sessionID, default: []] += missing
                    continue
                }
                guard !clear.isEmpty, let arm = item.block.arm else {
                    // A session without any stroke may only not be analysed yet.
                    if !item.session.strokes.isEmpty { tally.void.append(item.block.blockID) }
                    continue
                }
                tally.finished.append(TrialBlock(arm: arm, in: clear.filter { !$0 }.count, total: clear.count))
            }
            return tally
        }.sorted { $0.trialID < $1.trialID }
    }

    /// The verdict of a trial. Before every planned block is finished it is `notEnough`, with counts only:
    /// looking early and stopping at a good moment finds effects that are not there.
    public static func run(_ tally: TrialTally, seed: UInt64) -> TrialReport {
        if tally.isComplete { return run(tally.finished, seed: seed) }
        return summary(tally.finished)
    }

    private static func summary(_ blocks: [TrialBlock]) -> TrialReport {
        let old = blocks.filter { $0.arm == "old" }
        let new = blocks.filter { $0.arm == "new" }
        return TrialReport(verdict: .notEnough, oldBlocks: old.count, newBlocks: new.count,
                           oldStrokes: old.reduce(0) { $0 + $1.total }, newStrokes: new.reduce(0) { $0 + $1.total })
    }

    /// The calculation alone. Blocks without a clear result are left out.
    public static func run(_ blocks: [TrialBlock], seed: UInt64) -> TrialReport { compare(blocks, seed: seed).report }

    /// The same calculation, and the differences it found by shuffling. `chance` is `nil` with `notEnough`.
    public static func compare(_ blocks: [TrialBlock], seed: UInt64) -> (report: TrialReport, chance: TrialChance?) {
        let used = blocks.filter { $0.total > 0 && ($0.arm == "old" || $0.arm == "new") }
        var report = summary(used)
        guard min(report.oldBlocks, report.newBlocks) >= TennisConfig.trialMinBlocks else { return (report, nil) }

        let rates = used.map { Double($0.in) / Double($0.total) }
        var isNew = used.map { $0.arm == "new" }
        func difference() -> Double {
            var sums = (old: 0.0, new: 0.0)
            for i in rates.indices { if isNew[i] { sums.new += rates[i] } else { sums.old += rates[i] } }
            return sums.new / Double(report.newBlocks) - sums.old / Double(report.oldBlocks)
        }
        let observed = difference()
        var generator = SplitMix64(seed: seed)
        var shuffled: [Double] = []
        shuffled.reserveCapacity(TennisConfig.trialPermutations)
        for _ in 0..<TennisConfig.trialPermutations {
            generator.shuffle(&isNew)
            shuffled.append(difference())
        }
        let extreme = shuffled.filter { abs($0) >= abs(observed) - 1e-12 }.count
        let p = Double(extreme + 1) / Double(TennisConfig.trialPermutations + 1)
        report.diff = observed
        report.p = p
        report.verdict = p < TennisConfig.trialAlpha ? (observed > 0 ? .works : .worse) : .unclear
        // One ball more in one block changes the difference by this much.
        let step = (1 / Double(report.newBlocks) + 1 / Double(report.oldBlocks)) / Double(used.map(\.total).max() ?? 1)
        return (report, TrialChance(shuffled, around: observed, step: step))
    }
}

public struct TrialPlan: Sendable {
    /// Order of the blocks, drawn before play: `blocksPerArm` times `"old"` and as many `"new"`.
    public static func make(blocksPerArm: Int, seed: UInt64) -> [String] {
        let count = max(0, blocksPerArm)
        var order = [String](repeating: "old", count: count) + [String](repeating: "new", count: count)
        var generator = SplitMix64(seed: seed)
        generator.shuffle(&order)
        return order
    }
}
