import Foundation
import TennisCore

/// The share of balls in of both ways, as the comparison sees it: every block weighs the same.
struct TrialShares: Equatable, Sendable {
    let old: Double
    let new: Double

    init(old: Double, new: Double) { (self.old, self.new) = (old, new) }

    init?(_ blocks: [TrialBlock]) {
        guard let old = Self.mean(blocks, arm: "old"), let new = Self.mean(blocks, arm: "new") else { return nil }
        self.init(old: old, new: new)
    }

    private static func mean(_ blocks: [TrialBlock], arm: String) -> Double? {
        let shares = blocks.filter { $0.arm == arm && $0.total > 0 }.map { Double($0.in) / Double($0.total) }
        return shares.isEmpty ? nil : shares.reduce(0, +) / Double(shares.count)
    }
}

/// What the trials need of one session, much smaller than the whole bundle.
struct PlayedSession: Sendable {
    var session: TrialSession
    var isUnverified: Bool

    init(_ bundle: SessionBundle) {
        // `events` holds the strokes added by hand too.
        session = TrialSession(info: bundle.info, blocks: bundle.blocks, strokes: bundle.events, rows: bundle.rows)
        isUnverified = bundle.sync?.status == .unverified
    }
}

struct TrialProgress: Equatable, Sendable {
    /// Everything the trial screen may show before the end.
    var ready = 0
    var planned = 0
    /// Strokes in played blocks that still need a result, by session.
    var unrecorded: [String: [String]] = [:]
    /// Played blocks without one clear result, by their place in the order.
    var void: [Int] = []
    var unverifiedSessions = 0
    /// Only once every planned block is finished; looking earlier would invite stopping at a lucky moment.
    var report: TrialReport?
    /// Together with `report`.
    var shares: TrialShares?

    static func load(_ trial: Trial, from repository: SessionRepository) async -> TrialProgress {
        var bundles: [SessionBundle] = []
        for id in Set(trial.runs.map(\.sessionID)) {
            if let bundle = try? await repository.bundle(id) { bundles.append(bundle) }
        }
        return make(trial, bundles: bundles)
    }

    /// `nil` before the end.
    func answer(for trial: Trial) -> TrialAnswer? {
        report.map { TrialAnswer($0, unverified: unverifiedSessions, change: trial.change, shares: shares) }
    }

    static func make(_ trial: Trial, bundles: [SessionBundle]) -> TrialProgress {
        make(trial, sessions: bundles.filter { bundle in bundle.blocks.contains { $0.trialID == trial.id } }.map { PlayedSession($0) })
    }

    static func make(_ trial: Trial, sessions: [PlayedSession]) -> TrialProgress {
        var progress = TrialProgress(planned: trial.order.count)
        let played = sessions.filter { item in item.session.blocks.contains { $0.trialID == trial.id } }
        progress.unverifiedSessions = played.filter(\.isUnverified).count
        guard let tally = TrialAnalysis.tallies(played.map(\.session)).first(where: { $0.trialID == trial.id }) else { return progress }
        progress.ready = tally.finished.count
        progress.unrecorded = tally.unrecorded
        progress.void = trial.runs.map(\.index).filter { tally.void.contains(trial.blockID($0)) }.sorted()
        if tally.isComplete {
            progress.report = TrialAnalysis.run(tally, seed: trial.seed)
            progress.shares = TrialShares(tally.finished)
        }
        return progress
    }
}
