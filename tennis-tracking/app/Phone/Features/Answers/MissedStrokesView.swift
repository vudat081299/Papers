import SwiftUI
import TennisCore

/// The missed forehands of one session, played one after another.
@MainActor
struct MissedStrokesView: View {
    @State private var model: ReviewModel
    private let movement: Movement?

    /// `movement`: only the strokes hit while running or standing; `nil` for all.
    init(app: AppModel, sessionID: String, movement: Movement? = nil) {
        _model = State(initialValue: ReviewModel(app: app, sessionID: sessionID))
        self.movement = movement
    }

    var body: some View {
        content
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .screenBackground()
            .task { if model.bundle == nil { await model.load() } }
    }

    @ViewBuilder private var content: some View {
        if model.loadFailed {
            EmptyState("Không đọc được buổi này", text: "Một file trong buổi có thể đã hỏng. Các buổi khác không bị ảnh hưởng.").bandNavigation("Cú hỏng")
        } else if model.bundle == nil {
            ProgressView("Đang mở…").frame(maxWidth: .infinity, maxHeight: .infinity).bandNavigation("Cú hỏng")
        } else {
            ReelView(model: model, items: model.items.filter(isShown))
        }
    }

    private func isShown(_ item: StrokeItem) -> Bool {
        item.kind == .forehand && item.outcome?.isMiss == true && (movement == nil || item.runMPS.map(TrackSmoother.movement) == movement)
    }
}
