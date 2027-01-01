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
        SheetPage("Tên bài tập", exit: .cancel, other: .init(title: "Lưu", run: save), detents: [.medium]) {
            Card {
                TextField("Ví dụ: thuận tay chéo sân", text: $drill).inputField()
                Text("Các buổi cùng tên bài tập được so với nhau, và được gộp lại để xem cuối buổi có hỏng nhiều hơn không.").smallPrint()
            }
        }
    }

    private func save() {
        Task {
            await model.app.setDrill(drill, session: model.sessionID)
            await model.load()
            dismiss()
        }
    }
}
