import SwiftUI

/// The name of the drill: sessions with the same name are compared with each other.
@MainActor
struct DrillEditor: View {
    let model: ReviewModel
    @State private var drill: String
    @Environment(\.dismiss) private var dismiss

    init(model: ReviewModel) {
        self.model = model
        _drill = State(initialValue: model.bundle?.info.drill ?? "")
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextField("Ví dụ: thuận tay chéo sân", text: $drill).frame(minHeight: Touch.small)
                } footer: {
                    Text("Các buổi cùng tên bài tập được so với nhau, và được gộp lại để xem cuối buổi có hỏng nhiều hơn không.")
                }
                .listRowBackground(Palette.surface)
            }
            .scrollContentBackground(.hidden)
            .screenBackground()
            .navigationTitle("Tên bài tập")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Huỷ") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button("Lưu", action: save) }
            }
        }
        .presentationDetents([.medium])
    }

    private func save() {
        Task {
            await model.app.setDrill(drill, session: model.sessionID)
            await model.load()
            dismiss()
        }
    }
}
