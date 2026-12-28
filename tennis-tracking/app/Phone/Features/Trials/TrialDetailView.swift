import SwiftUI

/// An earlier trial, opened from the practice page.
@MainActor
struct TrialDetailView: View {
    @State private var model: TrialModel
    @Environment(\.dismiss) private var dismiss

    init(app: AppModel, trialID: String) { _model = State(initialValue: TrialModel(app: app, trialID: trialID)) }

    var body: some View {
        content
            .onAppear(perform: reload)
            .onChange(of: model.app.analysis.revision) { reload() }
            .onChange(of: model.trial == nil) { if model.trial == nil { dismiss() } }
    }

    @ViewBuilder private var content: some View {
        if let trial = model.trial {
            TrialScreen(model: model, trial: trial, isMainPage: false) { EmptyView() }
                .tint(Palette.accent)
                .nightNavigation(trial.name)
                .toolbar { TrialMenu { await model.delete() } }
        } else {
            EmptyState("Phiên này đã bị xoá", text: "Các buổi đã quay vẫn còn ở mục Buổi chơi.")
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .screenBackground()
                .bandNavigation("Phiên thử")
        }
    }

    private func reload() { Task { await model.load() } }
}
