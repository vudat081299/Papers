import SwiftUI

@MainActor
struct TrialDetailView: View {
    @State private var model: TrialModel
    @State private var asksToDelete = false
    @State private var recording: SessionStrokes?
    @Environment(\.dismiss) private var dismiss

    init(app: AppModel, trialID: String) { _model = State(initialValue: TrialModel(app: app, trialID: trialID)) }

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .screenBackground()
            .navigationBarTitleDisplayMode(.inline)
            .confirmationDialog("Xoá phiên thử nghiệm?", isPresented: $asksToDelete, titleVisibility: .visible) {
                Button("Xoá", role: .destructive) {
                    Task {
                        await model.delete()
                        dismiss()
                    }
                }
            } message: {
                Text("Các buổi đã quay vẫn còn. Chỉ mất thứ tự bốc thăm và kết quả so sánh.")
            }
            .sheet(item: $recording, onDismiss: { Task { await model.load() } }) { OutcomeWalkView(walk: model.walk($0)) }
            .onAppear { Task { await model.load() } }
            .onChange(of: model.app.analysis.revision) { Task { await model.load() } }
    }

    @ViewBuilder private var content: some View {
        if let trial = model.trial {
            TrialPage(trial: trial, progress: model.progress, toRecord: model.toRecord, onRecord: { recording = $0 }, onReplay: { Task { await model.replay() } })
                .toolbar {
                    Menu("Thêm", systemImage: "ellipsis.circle") {
                        Button("Xoá phiên thử nghiệm", systemImage: "trash", role: .destructive) { asksToDelete = true }
                    }
                }
        } else {
            EmptyState("Phiên này đã bị xoá", text: "Các buổi đã quay vẫn còn ở mục Buổi chơi.")
        }
    }
}
