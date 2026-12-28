import SwiftUI

/// The third main page: what is being tried now, and what came out of earlier trials.
@MainActor
struct PracticeView: View {
    @State private var model: PracticeModel

    init(app: AppModel) { _model = State(initialValue: PracticeModel(app: app)) }

    private struct Basis: Equatable {
        let trials: [Trial]
        let revision: Int
    }

    var body: some View {
        NavigationStack {
            content
                .toolbar(.hidden, for: .navigationBar)
                .navigationDestination(for: Trial.ID.self) { TrialDetailView(app: model.app, trialID: $0) }
                // Also when the player comes back from a page behind this one.
                .task(id: Basis(trials: model.app.trials, revision: model.app.analysis.revision)) { await model.load() }
        }
    }

    @ViewBuilder private var content: some View {
        switch model.state {
        case .loading: LoadingTop("Đang mở…").mainBar()
        case .none: NoTrialPage().mainBar()
        case .trial(let current):
            if let trial = current.trial {
                TrialScreen(model: current, trial: trial, isMainPage: true) {
                    OtherTrialsPart(trials: model.others(than: trial), answers: model.answers, offersNew: !TrialStage(trial, current.progress).isOver)
                }
                .mainBar(filmsItself: trial.nextIndex != nil)
            } else {
                // Just deleted; the list is being read again.
                LoadingTop("Đang mở…").mainBar()
            }
        }
    }
}
