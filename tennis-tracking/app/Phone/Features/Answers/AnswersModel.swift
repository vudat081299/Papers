import Foundation
import Observation
import TennisCore

/// Everything the answers page says, worked out from all sessions.
@MainActor
@Observable
final class AnswersModel {
    struct Results: Equatable, Sendable {
        let miss: MissAnswer
        let missed: MissedForehands
        /// `nil` while the app does not know what to practise.
        let suggestion: PracticeSuggestion?
        /// The session whose forehands are worth recording next.
        let toRecord: SessionStrokes?
        let questions: [PlayerQuestion]
    }

    private(set) var results: Results?
    @ObservationIgnored let app: AppModel

    init(app: AppModel) { self.app = app }

    func load() async { results = await Self.results(app.allRows()) }

    func walk(_ forehands: SessionStrokes) -> OutcomeWalk {
        OutcomeWalk(review: ReviewModel(app: app, sessionID: forehands.id), purpose: .forehands)
    }

    /// `sessions`: oldest first.
    nonisolated static func results(_ sessions: [SessionRows]) async -> Results {
        let (report, unverified) = SessionRows.miss(sessions)
        let tiredness = SessionRows.fatigue(sessions)
        let miss = MissAnswer(report, unverified: unverified, time: TimeToAnswer(sessions, goal: report.nextLook ?? TennisConfig.missMinTotal))
        let suggestion = PracticeSuggestion(report)
        return Results(miss: miss, missed: MissedForehands(sessions), suggestion: suggestion, toRecord: toRecord(sessions), questions: [
            .placesOfMisses(EarlyLook(sessions)),
            .usualPlace(sessions),
            .tiredness(tiredness.report, unverified: tiredness.unverified),
            .lastSession(sessions),
            .swingSpeed(sessions),
        ] + (suggestion == nil ? [.noSuggestion(miss.state)] : []) + [.method(miss)])
    }

    nonisolated private static func toRecord(_ sessions: [SessionRows]) -> SessionStrokes? {
        guard let next = OutcomeQueue.sessions(sessions).first else { return nil }
        let info = next.session.info
        return SessionStrokes(id: info.sessionID, date: info.startedDate, count: next.open, total: next.session.rows.filter { $0.kind == .forehand }.count)
    }
}
