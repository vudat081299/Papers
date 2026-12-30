import SwiftUI

/// The page "Thể lực" with its numbers. `session`: the one it opens with; `nil`: the newest.
@MainActor
struct HealthView: View {
    private let app: AppModel
    @State private var model: HealthModel
    @State private var showsSettings = false

    private struct Basis: Equatable {
        let sessions: [SessionCard]?
        let revision: Int
        let heartMax: Int?
    }

    init(app: AppModel, session: String? = nil) {
        self.app = app
        _model = State(initialValue: HealthModel(session: session))
    }

    var body: some View {
        HealthPage(report: model.report, span: Bindable(model).span) { showsSettings = true }
            .screenBackground()
            .nightNavigation("Thể lực")
            .sheet(isPresented: $showsSettings, onDismiss: { app.cloud.changed() }) { SettingsView().environment(app) }
            .task(id: Basis(sessions: app.sessions, revision: app.analysis.revision, heartMax: app.settings.heartMax)) { await model.load(app) }
    }
}
