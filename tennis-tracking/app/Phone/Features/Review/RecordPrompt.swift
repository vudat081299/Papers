import SwiftUI
import TennisCore

/// Recording results is most of the work after a session, so the way into it is one row: the forehands, and next to them the marked strokes.
@MainActor
struct RecordPrompt: View {
    let forehands: Int
    let marked: Int
    /// The filled button of the screen, or a quieter one where the screen has another.
    var isMain = true
    let start: (OutcomeWalkView.Purpose) -> Void

    var body: some View {
        HStack(spacing: Space.s) {
            if forehands > 0 {
                row("Còn \(forehands) cú thuận tay chưa ghi", spoken: "Ghi kết quả \(forehands) cú thuận tay", .forehands)
                if marked > 0 { flag }
            } else {
                row("Còn \(marked) cú đã đánh dấu chưa ghi", spoken: "Ghi kết quả \(marked) cú đã đánh dấu", .marked)
            }
        }
    }

    @ViewBuilder private func row(_ text: String, spoken: String, _ purpose: OutcomeWalkView.Purpose) -> some View {
        let button = Button { start(purpose) } label: {
            HStack(spacing: Space.xs) {
                Text(text).fontWeight(.medium).multilineTextAlignment(.leading)
                Spacer(minLength: Space.s)
                Text("Ghi")
                Image(systemName: "chevron.right").font(.caption.weight(.bold))
            }
            .font(.subheadline.bold())
        }
        .accessibilityLabel(spoken)
        if isMain { button.buttonStyle(.primary) } else { button.buttonStyle(.secondary) }
    }

    private var flag: some View {
        Button { start(.marked) } label: {
            HStack(spacing: Space.xs) {
                Image(systemName: "flag.fill")
                Text("\(marked)").monospacedDigit()
            }
            .font(.subheadline.bold())
        }
        .buttonStyle(.secondary)
        .fixedSize(horizontal: true, vertical: false)
        .accessibilityLabel("Ghi kết quả \(marked) cú đã đánh dấu")
    }
}

extension RecordPrompt {
    /// `nil` when nothing is left to record.
    init?(_ model: ReviewModel, isMain: Bool = true, start: @escaping (OutcomeWalkView.Purpose) -> Void) {
        let forehands = model.bundle?.hasClips == true ? OutcomeQueue.forehands(model.rows).count : 0
        let marked = model.items.filter { $0.isMarked && $0.outcome == nil }.count
        guard forehands + marked > 0 else { return nil }
        self.init(forehands: forehands, marked: marked, isMain: isMain, start: start)
    }
}
