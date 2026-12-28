import Foundation
import Observation
import TennisCore

/// Everything the answers screen says, worked out from all sessions.
@MainActor
@Observable
final class AnswersModel {
    struct Results: Sendable {
        /// The newest session with strokes: something to look at long before the answers are ready.
        struct Latest: Sendable {
            var id: String
            var date: Date
            var counts: [StrokeKind: Int]
            var hasClips: Bool
            /// Marked strokes without a result.
            var marked: Int
        }

        /// The session whose forehands are worth recording next.
        struct ToRecord: Sendable {
            var id: String
            var date: Date
            var count: Int
        }

        var strokes: Int
        var recorded: Int
        var sessions: Int
        var latest: Latest?
        var toRecord: ToRecord?
        var load: WeeklyLoad
        var report: MissReport
        var miss: MissAnswer
        var fatigue: FatigueAnswer
        /// `nil` while the app does not know what to practise.
        var practice: PracticeSuggestion?
    }

    private(set) var results: Results?
    @ObservationIgnored let app: AppModel

    init(app: AppModel) { self.app = app }

    func load() async { results = await Self.compute(app.allRows()) }

    func walk(_ purpose: OutcomeWalk.Purpose, session id: String) -> OutcomeWalk {
        OutcomeWalk(review: ReviewModel(app: app, sessionID: id), purpose: purpose)
    }

    nonisolated private static func compute(_ sessions: [SessionRows]) async -> Results {
        let rows = sessions.flatMap(\.rows)
        let report = MissAnalysis.run(rows)
        let latest = sessions.last { !$0.rows.isEmpty }.map { session in
            Results.Latest(id: session.info.sessionID, date: session.info.startedDate ?? .distantPast, counts: SessionSummary.counts(session.rows),
                           hasClips: session.hasClips, marked: OutcomeQueue.open(session.rows, among: session.marked).count)
        }
        let toRecord = OutcomeQueue.sessions(sessions).first.map { next in
            Results.ToRecord(id: next.session.info.sessionID, date: next.session.info.startedDate ?? .distantPast, count: next.open)
        }
        return Results(strokes: rows.count, recorded: rows.filter { $0.outcome != nil }.count, sessions: sessions.count, latest: latest,
                       toRecord: toRecord, load: WeeklyLoad(sessions), report: report, miss: MissAnswer(sessions), fatigue: FatigueAnswer(sessions),
                       practice: PracticeSuggestion(report))
    }
}
