import SwiftUI

/// Answers that need several sessions: misses, tiredness, what to practise next, and the trials that test it.
@MainActor
struct AnswersView: View {
    @State private var model: AnswersModel
    @State private var recording: SessionStrokes?
    private let onFilm: (() -> Void)?

    /// `onFilm`: opens the camera, for a player without any session.
    init(app: AppModel, onFilm: (() -> Void)? = nil) {
        _model = State(initialValue: AnswersModel(app: app))
        self.onFilm = onFilm
    }

    var body: some View {
        NavigationStack {
            content
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .screenBackground()
                .bandNavigation("Trả lời")
                .mainBar()
        }
        .sheet(item: $recording, onDismiss: { Task { await model.load() } }) { forehands in
            OutcomeWalkView(walk: model.walk(forehands))
        }
        // Appearing again after new results were tapped in must recompute too.
        .onAppear { Task { await model.load() } }
        .onChange(of: model.app.analysis.revision) { Task { await model.load() } }
    }

    @ViewBuilder private var content: some View {
        if let results = model.results {
            AnswersPage(results: results, trials: model.app.trials, outcomes: model.outcomes, onFilm: onFilm) { recording = $0 }
        } else {
            ProgressView("Đang tính…")
        }
    }
}
