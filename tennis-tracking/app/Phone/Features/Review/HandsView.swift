import SwiftUI
import TennisCore

/// Which hand held the racket and which wore the Watch, for a session that was recorded with the wrong setting.
@MainActor
struct HandsView: View {
    let model: ReviewModel
    @State private var racket: Hand
    @State private var watch: Hand
    @State private var alsoLater: Bool
    @State private var isSaving = false
    @Environment(\.dismiss) private var dismiss

    init(model: ReviewModel) {
        self.model = model
        let settings = model.app.settings
        let info = model.bundle?.info
        _racket = State(initialValue: info?.racketHand ?? settings.racketHand)
        _watch = State(initialValue: info?.watchWrist ?? settings.watchWrist)
        // Recorded with the current settings: if they were wrong here, they are wrong for the next session too.
        _alsoLater = State(initialValue: info?.racketHand == settings.racketHand && info?.watchWrist == settings.watchWrist)
    }

    var body: some View {
        SheetPage("Tay cầm vợt", exit: .cancel, other: .init(title: "Lưu", isEnabled: !isSaving, run: save)) {
            Card {
                HandPickers(racket: $racket, watch: $watch)
                Text("Khai nhầm tay thì gần như mọi cú thuận tay và trái tay bị đổi chỗ cho nhau.").smallPrint()
            }
            Card {
                Toggle("Dùng cho cả những buổi sau", isOn: $alsoLater).switchLook()
                Text("Lưu xong app đoán lại loại của mọi cú trong buổi này. Những cú bạn đã tự sửa và kết quả đã có thì giữ nguyên.").smallPrint()
            }
        }
    }

    private func save() {
        isSaving = true
        if alsoLater {
            model.app.settings.racketHand = racket
            model.app.settings.watchWrist = watch
        }
        Task {
            let info = model.bundle?.info
            if info?.racketHand != racket || info?.watchWrist != watch {
                _ = await model.setHands(racket: racket, watch: watch)
            } else {
                await model.confirmHands()
            }
            dismiss()
        }
    }
}
