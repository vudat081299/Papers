import SwiftUI
import TennisCore

/// What stands above both parts of a session: the analysis, a doubt about the hands, and the results still to record. Nothing when all is well.
@MainActor
struct SessionNews: View {
    let model: ReviewModel
    let handCheck: HandCheck?
    let banner: AnalysisBanner?
    let onHands: () -> Void
    let prompt: RecordPrompt?

    init?(_ model: ReviewModel, banner: AnalysisBanner, onHands: @escaping () -> Void,
          onRecord: @escaping (OutcomeWalkView.Purpose) -> Void) {
        self.model = model
        handCheck = model.bundle.flatMap { HandCheck(info: $0.info, work: $0.work, items: model.items) }
        self.banner = model.state == nil || model.state == .done ? nil : banner
        self.onHands = onHands
        prompt = RecordPrompt(model, start: onRecord)
        if self.banner == nil, prompt == nil, handCheck == nil { return nil }
    }

    var body: some View {
        VStack(spacing: Space.m) {
            banner
            if let handCheck {
                HandQuestion(check: handCheck, onOpen: onHands) { Task { await model.confirmHands() } }
            }
            prompt
        }
    }
}
