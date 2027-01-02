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
    @ObservationIgnored private let strokes: SeasonStrokes

    init(app: AppModel) {
        self.app = app
        strokes = SeasonStrokes(library: app.library)
    }

    func load() async {
        let sessions = await app.allRows()
        let results = await Self.results(sessions, strokes.season(sessions))
        if !Task.isCancelled { self.results = results }
    }

    /// `sessions`: oldest first. Not on the main actor: it goes through every stroke many times.
    nonisolated static func results(_ sessions: [SessionRows], _ season: SeasonStrokes.Season) async -> Results {
        let advice = SeasonAdvice(sessions, ways: season.adviceWays)
        let questions = SeasonQuestions(season.sessions, ways: season.ways)
        let missed = MissedForehands(sessions)
        return Results(lost: LostAnswer(advice.lost), practice: advice.practice, needed: advice.lost.needed, missed: missed, toRecord: toRecord(sessions), questions: [
            .placesOfMisses(sessions),
            .running(questions.chase(), sessions, missed),
            .usualPlace(sessions),
            .tiredness(questions.tired()),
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
