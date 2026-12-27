import Foundation
import TennisCore

/// A before/after comparison. The order of the blocks is drawn once, when the trial is made.
struct Trial: Codable, Equatable, Identifiable, Sendable {
    struct Run: Codable, Equatable, Sendable {
        var index: Int
        var sessionID: String
        var blockID: String
    }

    var id: String
    var name: String
    var oldWay: String
    var newWay: String
    var strokesPerBlock: Int
    var seed: UInt64
    var order: [String]
    var createdAt: Date
    var runs: [Run] = []

    static func draw(name: String, oldWay: String, newWay: String, blocksPerArm: Int, strokesPerBlock: Int,
                     seed: UInt64 = .random(in: .min ... .max), now: Date = Date()) -> Trial {
        Trial(id: UUID().uuidString.lowercased(), name: name, oldWay: oldWay, newWay: newWay, strokesPerBlock: strokesPerBlock,
              seed: seed, order: TrialPlan.make(blocksPerArm: max(blocksPerArm, TennisConfig.trialMinBlocks), seed: seed), createdAt: now)
    }

    /// First block not played yet; a block that was played over keeps its place in the order.
    var nextIndex: Int? {
        let done = Set(runs.map(\.index))
        return order.indices.first { !done.contains($0) }
    }

    func way(_ index: Int) -> String { order[index] == "new" ? newWay : oldWay }
    func armTitle(_ index: Int) -> String { order[index] == "new" ? "Cách mới" : "Cách cũ" }
    func blockID(_ index: Int) -> String { "\(id)-\(index + 1)" }

    mutating func record(index: Int, sessionID: String) {
        runs.removeAll { $0.index == index }
        runs.append(Run(index: index, sessionID: sessionID, blockID: blockID(index)))
    }
}

struct TrialProgress: Equatable, Sendable {
    /// Everything the trial screen may show before the end.
    var ready = 0
    var planned = 0
    /// Strokes in played blocks that still need a result, by session.
    var unrecorded: [String: Int] = [:]
    var unverifiedSessions = 0
    /// Only once every planned block is finished; looking earlier would invite stopping at a lucky moment.
    var report: TrialReport?

    static func make(_ trial: Trial, bundles: [SessionBundle]) -> TrialProgress {
        var progress = TrialProgress(planned: trial.order.count)
        let played = bundles.filter { bundle in bundle.blocks.contains { $0.trialID == trial.id } }
        progress.unverifiedSessions = played.filter { $0.sync?.status == .unverified }.count
        // `events` holds the strokes added by hand too.
        let sessions = played.map { TrialSession(info: $0.info, blocks: $0.blocks, strokes: $0.events, rows: $0.rows) }
        guard let tally = TrialAnalysis.tallies(sessions).first(where: { $0.trialID == trial.id }) else { return progress }
        progress.ready = tally.finished.count
        progress.unrecorded = tally.unrecorded
        if tally.isComplete { progress.report = TrialAnalysis.run(tally, seed: trial.seed) }
        return progress
    }
}

struct TrialAnswer: Equatable, Sendable {
    var headline: String
    var detail: String

    init(_ report: TrialReport, unverified: Int) {
        let size = "\(report.newBlocks) lượt cách mới, \(report.oldBlocks) lượt cách cũ, \(report.newStrokes + report.oldStrokes) cú."
            + SessionRows.unverifiedNote(unverified)
        guard let diff = report.diff, let p = report.p, report.verdict != .notEnough else {
            headline = "Chưa rõ"
            detail = "Chưa đủ \(TennisConfig.trialMinBlocks) lượt có kết quả ở mỗi cách. Hiện có \(size)"
            return
        }
        let points = Format.number(abs(diff) * 100)
        let chance = p < 0.01 ? "dưới 1 trong 100 lần" : "khoảng \(Format.number(p * 100)) trong 100 lần"
        switch report.verdict {
        case .works: headline = "Cách mới có tác dụng"
        case .worse: headline = "Cách mới làm hỏng nhiều hơn"
        default: headline = "Chưa rõ"
        }
        let direction = diff >= 0 ? "cao hơn" : "thấp hơn"
        detail = report.verdict == .unclear
            ? "Tỷ lệ vào sân của cách mới \(direction) \(points) điểm phần trăm, nhưng xáo ngẫu nhiên cũng ra mức này \(chance). Tính trên \(size)"
            : "Tỷ lệ vào sân \(direction) \(points) điểm phần trăm. Xáo ngẫu nhiên chỉ ra mức này \(chance). Tính trên \(size)"
    }
}
