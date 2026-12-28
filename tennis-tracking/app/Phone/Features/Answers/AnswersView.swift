import SwiftUI

/// The second main page: answers that need several sessions.
@MainActor
struct AnswersView: View {
    @State private var model: AnswersModel
    @State private var recording: SessionStrokes?
    /// How often results were tapped in from here.
    @State private var walks = 0

    init(app: AppModel) { _model = State(initialValue: AnswersModel(app: app)) }

    var body: some View {
        NavigationStack {
            content
                .mainBar()
                .toolbar(.hidden, for: .navigationBar)
                .navigationDestination(for: AnswersRoute.self, destination: destination)
                // Also when the player comes back from a page behind this one, where results can change too.
                .task(id: [model.app.analysis.revision, walks]) { await model.load() }
        }
        .sheet(item: $recording, onDismiss: { walks += 1 }) { OutcomeWalkView(app: model.app, sessionID: $0.id, purpose: .forehands) }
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
}
