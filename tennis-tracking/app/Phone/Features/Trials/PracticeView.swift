import SwiftUI

/// The third main page: what is being tried now, and what came out of earlier trials.
@MainActor
struct PracticeView: View {
    @State private var model: PracticeModel

    init(app: AppModel) { _model = State(initialValue: PracticeModel(app: app)) }

    var body: some View {
        NavigationStack {
            content
                .toolbar(.hidden, for: .navigationBar)
                .navigationDestination(for: Trial.ID.self) { TrialDetailView(app: model.app, trialID: $0) }
        }
        .onAppear(perform: reload)
        .onChange(of: model.app.trials) { reload() }
        .onChange(of: model.app.analysis.revision) { reload() }
    }

    @ViewBuilder private var content: some View {
        switch model.state {
        case .loading: LoadingTop("Đang mở…").mainBar()
        case .none: NoTrialPage().mainBar()
        case .trial(let current):
            if let trial = current.trial {
                TrialScreen(model: current, trial: trial, isMainPage: true) {
                    OtherTrialsPart(trials: model.others(than: trial), answers: model.answers, offersNew: model.answers[trial.id] == nil)
                }
                .mainBar(filmsItself: trial.nextIndex != nil)
            } else {
                NoTrialPage().mainBar()
            }
        }
    }

    private func reload() { Task { await model.load() } }
}
