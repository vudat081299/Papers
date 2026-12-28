import Foundation
import Observation
import TennisCore

/// Everything the answers screen says, worked out from all sessions.
@MainActor
@Observable
final class AnswersModel {
    struct Results: Sendable {
        var strokes: Int
        var sessions: Int
        var miss: MissAnswer
        var fatigue: FatigueAnswer
        var early: EarlyLook?
        /// `nil` while the app does not know what to practise.
        var practice: PracticeSuggestion?
        /// The session whose forehands are worth recording next.
        var toRecord: SessionStrokes?
        var load: WeeklyLoad
    }

    private(set) var results: Results?
    /// What came out of the trials that are over, by trial.
    private(set) var outcomes: [String: TrialAnswer] = [:]
    @ObservationIgnored let app: AppModel

    init(app: AppModel) { self.app = app }

    func load() async {
        results = await Self.compute(app.allRows())
        var outcomes: [String: TrialAnswer] = [:]
        for trial in app.trials where trial.nextIndex == nil {
            outcomes[trial.id] = await TrialProgress.load(trial, from: app.repository).answer(for: trial)
        }
        self.outcomes = outcomes
    }

    func walk(_ forehands: SessionStrokes) -> OutcomeWalk {
        OutcomeWalk(review: ReviewModel(app: app, sessionID: forehands.id), purpose: .forehands)
    }

    nonisolated private static func compute(_ sessions: [SessionRows]) async -> Results {
        let report = MissAnalysis.run(sessions.flatMap(\.rows))
        let toRecord = OutcomeQueue.sessions(sessions).first.map { next in
            SessionStrokes(id: next.session.info.sessionID, date: next.session.info.startedDate, count: next.open)
        }
        return Results(strokes: sessions.reduce(0) { $0 + $1.rows.count }, sessions: sessions.count,
                       miss: MissAnswer(report, unverified: SessionRows.unverified(sessions, used: report.sessions)), fatigue: FatigueAnswer(sessions),
                       early: EarlyLook(sessions), practice: PracticeSuggestion(report), toRecord: toRecord, load: WeeklyLoad(sessions))
    }
}
