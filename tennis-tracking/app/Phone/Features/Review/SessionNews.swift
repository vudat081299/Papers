import SwiftUI
import TennisCore

/// What stands above both parts of a session: the analysis, doubts about the data, and the results still to record. Nothing when all is well.
@MainActor
struct SessionNews: View {
    let model: ReviewModel
    let isUnverified: Bool
    let handCheck: HandCheck?
    let banner: AnalysisBanner?
    let onClock: () -> Void
    let onHands: () -> Void
    let prompt: RecordPrompt?

    init?(_ model: ReviewModel, banner: AnalysisBanner, onClock: @escaping () -> Void, onHands: @escaping () -> Void,
          onRecord: @escaping (OutcomeWalkView.Purpose) -> Void) {
        self.model = model
        isUnverified = model.bundle?.sync?.status == .unverified
        handCheck = model.bundle.flatMap { HandCheck(info: $0.info, work: $0.work, items: model.items) }
        self.banner = model.state == nil || model.state == .done ? nil : banner
        self.onClock = onClock
        self.onHands = onHands
        prompt = RecordPrompt(model, start: onRecord)
        if self.banner == nil, prompt == nil, !isUnverified, handCheck == nil { return nil }
    }

    var body: some View {
        VStack(spacing: Space.m) {
            banner
            if isUnverified {
                doubt("Giờ hai máy chưa được kiểm",
                      "Mở 3 cú, ở đầu, giữa và cuối buổi: lúc vung nhanh nhất trong hình phải trùng đỉnh của đường tốc độ. Nếu lệch, hãy khớp giờ bằng tay.",
                      "Khớp giờ bằng tay", onClock)
            }
            if let handCheck {
                HandQuestion(check: handCheck, onOpen: onHands) { Task { await model.confirmHands() } }
            }
            prompt
        }
    }

    private func doubt(_ title: String, _ text: String, _ action: String, _ act: @escaping () -> Void) -> some View {
        VStack(spacing: Space.xs) {
            Notice(.warning, title: title, text: text)
            Button(action, action: act).buttonStyle(.text)
        }
    }
}
