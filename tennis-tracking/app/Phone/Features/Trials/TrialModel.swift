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

    init(app: AppModel, trialID: String, progress: TrialProgress? = nil) {
        self.app = app
        self.trialID = trialID
        self.progress = progress
    }

    /// `nil` once it is deleted.
    var trial: Trial? { app.trials.first { $0.id == trialID } }

    /// Sessions with strokes left to record, oldest first.
    var toRecord: [SessionStrokes] {
        (progress?.unrecorded ?? [:]).map { id, strokes in
            SessionStrokes(id: id, date: app.sessions?.first { $0.id == id }?.date, count: strokes.count)
        }
        .sorted { ($0.date ?? .distantPast, $0.id) < ($1.date ?? .distantPast, $1.id) }
    }

    func load() async {
        guard let trial else { return }
        progress = await TrialProgress.load(trial, from: app.repository)
    }

    /// Only the strokes of this trial.
    func walk(_ session: SessionStrokes) -> OutcomeWalk {
        OutcomeWalk(review: ReviewModel(app: app, sessionID: session.id), purpose: .trial(Set(progress?.unrecorded[session.id] ?? [])))
    }

    func replay() async {
        guard var trial, let progress else { return }
        trial.replay(progress.void)
        await app.save(trial)
        await load()
    }

    func delete() async { await app.deleteTrial(trialID) }
}
