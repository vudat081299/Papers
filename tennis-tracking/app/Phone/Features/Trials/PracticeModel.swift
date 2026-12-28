import Foundation
import Observation

/// Which trial the practice page is about, and how the others came out.
@MainActor
@Observable
final class PracticeModel {
    enum State {
        case loading
        /// The player has made no trial yet.
        case none
        case trial(TrialModel)
    }

    private(set) var state = State.loading
    /// Of the trials that are over, by trial.
    private(set) var answers: [String: TrialAnswer] = [:]
    @ObservationIgnored let app: AppModel

    init(app: AppModel) { self.app = app }

    func load() async {
        let trials = app.trials
        var progress: [String: TrialProgress] = [:]
        var answers: [String: TrialAnswer] = [:]
        for trial in trials {
            let read = await TrialProgress.load(trial, from: app.repository)
            progress[trial.id] = read
            if case .over(let result) = TrialStage(trial, read) { answers[trial.id] = result.answer }
        }
        guard !Task.isCancelled else { return }
        self.answers = answers
        guard let current = Self.current(trials, over: Set(answers.keys)) else { state = .none; return }
        state = .trial(TrialModel(app: app, trialID: current.id, progress: progress[current.id]))
    }

    /// The newest trial with something left to do, or the newest that is over. `trials`: newest first.
    nonisolated static func current(_ trials: [Trial], over: Set<String>) -> Trial? { trials.first { !over.contains($0.id) } ?? trials.first }

    func others(than trial: Trial) -> [Trial] { app.trials.filter { $0.id != trial.id } }
}
