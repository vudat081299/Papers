import Foundation
import Observation
import TennisCore

/// Everything the answers page says, worked out from all sessions.
@MainActor
@Observable
final class AnswersModel {
    struct Results: Equatable, Sendable {
        let lost: LostAnswer
        let practice: NextPractice
        /// Strokes with a clear result, while it is too early for an advice.
        let needed: Int
        let missed: MissedForehands
        /// The session whose strokes are worth recording next.
        let toRecord: SessionStrokes?
        let questions: [PlayerQuestion]
    }

    private(set) var results: Results?
    @ObservationIgnored let app: AppModel

    init(app: AppModel) { self.app = app }

    func load() async {
        let sessions = await app.allRows()
        let results = await Self.results(sessions, app.advice(sessions))
        if !Task.isCancelled { self.results = results }
    }

    /// `sessions`: oldest first.
    nonisolated static func results(_ sessions: [SessionRows], _ advice: SeasonAdvice) async -> Results {
        let (report, unverified) = SessionRows.miss(sessions)
        let tiredness = SessionRows.fatigue(sessions)
        let miss = MissAnswer(report, unverified: unverified, time: TimeToAnswer(sessions, goal: report.nextLook ?? TennisConfig.missMinTotal))
        let missed = MissedForehands(sessions)
        return Results(lost: LostAnswer(advice.lost), practice: advice.practice, needed: advice.lost.needed, missed: missed, toRecord: toRecord(sessions), questions: [
            .placesOfMisses(sessions),
            .running(miss, missed),
            .usualPlace(sessions),
            .tiredness(tiredness.report, unverified: tiredness.unverified),
            .lastSession(sessions),
            .swingSpeed(sessions),
        ])
    }

    nonisolated static func toRecord(_ sessions: [SessionRows]) -> SessionStrokes? {
        guard let next = OutcomeQueue.sessions(sessions).first else { return nil }
        let info = next.session.info
        return SessionStrokes(id: info.sessionID, date: info.startedDate, count: next.open, total: next.total)
    }
}
