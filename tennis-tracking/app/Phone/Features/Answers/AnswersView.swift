import SwiftUI

/// The second main page: answers that need several sessions.
@MainActor
struct AnswersView: View {
    @State private var model: AnswersModel
    @State private var recording: SessionStrokes?

    init(app: AppModel) { _model = State(initialValue: AnswersModel(app: app)) }

    var body: some View {
        NavigationStack {
            content
                .mainBar()
                .toolbar(.hidden, for: .navigationBar)
                .navigationDestination(for: AnswersRoute.self, destination: destination)
        }
        .sheet(item: $recording, onDismiss: reload) { OutcomeWalkView(walk: model.walk($0)) }
        // Appearing again after new results were tapped in must recompute too.
        .onAppear(perform: reload)
        .onChange(of: model.app.analysis.revision) { reload() }
    }

    @ViewBuilder private var content: some View {
        if let results = model.results {
            AnswersPage(results: results) { recording = $0 }
        } else {
            LoadingTop("Đang tính…")
        }
    }

    @ViewBuilder private func destination(_ route: AnswersRoute) -> some View {
        switch route {
        case .sessions(let group): MissedSessionsView(group: group)
        case .strokes(let session, let movement): MissedStrokesView(app: model.app, sessionID: session.id, movement: movement)
        }
    }

    private func reload() { Task { await model.load() } }
}
