import Foundation
import TennisCore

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
