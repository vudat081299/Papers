import SwiftUI
import TennisCore

/// The missed forehands of one session, played one after another.
@MainActor
struct MissedStrokesView: View {
    @State private var model: ReviewModel

    init(app: AppModel, sessionID: String) { _model = State(initialValue: ReviewModel(app: app, sessionID: sessionID)) }

    var body: some View {
        Group {
            if model.loadFailed {
                EmptyState("Không đọc được buổi này", text: "Một file trong buổi có thể đã hỏng. Các buổi khác không bị ảnh hưởng.")
            } else if model.bundle == nil {
                ProgressView("Đang mở…")
            } else {
                ReelView(model: model, items: model.items.filter { $0.kind == .forehand && $0.outcome?.isMiss == true })
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .screenBackground()
        .task { if model.bundle == nil { await model.load() } }
    }
}
