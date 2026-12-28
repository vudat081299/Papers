import Foundation
import Observation

/// One trial on screen. The result stays hidden until every block is recorded: see `TrialProgress`.
@MainActor
@Observable
final class TrialModel {
    let app: AppModel
    let trialID: String
    /// `nil` until the sessions are read.
    private(set) var progress: TrialProgress?

    init(app: AppModel, trialID: String) {
        self.app = app
        self.trialID = trialID
    }

    /// `nil` once it is deleted.
    var trial: Trial? { app.trials.first { $0.id == trialID } }

    var answer: TrialAnswer? {
        guard let trial, let progress, let report = progress.report else { return nil }
        return TrialAnswer(report, unverified: progress.unverifiedSessions, change: trial.change)
    }

    func load() async {
        guard let trial else { return }
        progress = await Self.compute(trial, app.repository)
    }

    func delete() async { await app.deleteTrial(trialID) }

    /// The day of a session with strokes left to record.
    func date(of session: String) -> Date? { app.sessions?.first { $0.id == session }?.date }

    nonisolated private static func compute(_ trial: Trial, _ repository: SessionRepository) async -> TrialProgress {
        var bundles: [SessionBundle] = []
        for id in Set(trial.runs.map(\.sessionID)) {
            if let bundle = try? await repository.bundle(id) { bundles.append(bundle) }
        }
        return TrialProgress.make(trial, bundles: bundles)
    }
}
