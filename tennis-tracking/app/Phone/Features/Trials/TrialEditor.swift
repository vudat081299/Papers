import SwiftUI
import TennisCore

@MainActor
struct TrialEditor: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var draft: TrialDraft
    @State private var isSaving = false

    init(_ draft: TrialDraft = TrialDraft()) { _draft = State(initialValue: draft) }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Space.l) {
                ChangePicker(change: $draft.change)
                if draft.change == .technique {
                    Notice(.warning, title: "Tập 3 đến 4 tuần cho quen rồi mới thử",
                           text: "Kỹ thuật mới thường làm bạn đánh kém đi lúc đầu, thử ngay thì dễ bị chấm oan. Tạo sẵn rồi để đó cũng được.")
                }
                TrialPlanPart(draft: $draft)
                if draft.change != nil {
                    ways
                    create
                }
            }
            .foregroundStyle(Palette.ink)
            .padding(Space.page)
        }
        .scrollDismissesKeyboard(.interactively)
        .screenBackground()
        .bandNavigation("Phiên thử mới")
    }

    private var ways: some View {
        PagePart("So hai cách") {
            TrialField(label: "Tên", example: "đánh chéo sân khi bị ép", text: $draft.name)
            TrialField(label: "Cách cũ", example: "đánh như thường lệ", text: $draft.oldWay)
            TrialField(label: "Cách mới", example: "đánh bóng cao và sâu hơn", text: $draft.newWay)
            Text("Chỉ đổi một thứ, và đánh hai cách với cùng một lực: app chỉ đếm bóng vào sân.").font(.footnote).foregroundStyle(Palette.faint)
        }
    }

    @ViewBuilder private var create: some View {
        // Once saved, the trial stands in the list itself.
        let isTaken = !isSaving && draft.nameIsTaken(in: app.trials)
        if isTaken { Notice(.warning, text: "Tên này đã có. Hãy đặt tên khác.") }
        Button("Bốc thăm thứ tự và tạo") {
            isSaving = true
            Task {
                if await app.save(draft.draw()) { dismiss() } else { isSaving = false }
            }
        }
        .buttonStyle(.primary)
        .disabled(!draft.isComplete || isTaken || isSaving)
        Text("Thứ tự bốc một lần, không đổi. Kết quả chỉ hiện khi xong mọi lượt.")
            .font(.footnote).foregroundStyle(Palette.faint).multilineTextAlignment(.center).frame(maxWidth: .infinity)
    }
}

@MainActor
private struct TrialField: View {
    let label: String
    let example: String
    @Binding var text: String

    var body: some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            Text(label).font(.subheadline.weight(.semibold)).accessibilityHidden(true)
            TextField("Ví dụ: \(example)", text: $text, axis: .vertical)
                .inputField()
                .accessibilityLabel(label)
        }
    }
}
