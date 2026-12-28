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

    @Environment(\.dynamicTypeSize) private var typeSize

    private var isLarge: Bool { typeSize.isAccessibilitySize }

    var body: some View {
        if isLarge { VStack(spacing: Space.s) { buttons } } else { HStack(spacing: Space.s) { buttons } }
    }

    @ViewBuilder private var buttons: some View {
        if forehands > 0 {
            row("\(forehands) cú thuận tay chưa có kết quả", spoken: "Ghi kết quả \(forehands) cú thuận tay", .forehands)
            if marked > 0 { flag }
        } else {
            row("\(marked) cú đã đánh dấu chưa có kết quả", spoken: "Ghi kết quả \(marked) cú đã đánh dấu", .marked)
        }
    }

    @ViewBuilder private func row(_ text: String, spoken: String, _ purpose: OutcomeWalkView.Purpose) -> some View {
        let button = Button { start(purpose) } label: { rowLabel(text).font(.subheadline.bold()) }.accessibilityLabel(spoken)
        if isMain { button.buttonStyle(.primary) } else { button.buttonStyle(.secondary) }
    }

    private func rowLabel(_ text: String) -> some View {
        SideBySide(alignment: .center) {
            Text(text).fontWeight(.medium).multilineTextAlignment(.leading)
        } trailing: {
            HStack(spacing: Space.xs) {
                Text("Ghi")
                Image(systemName: "chevron.right").font(.caption.weight(.bold))
            }
        }
    }

    /// Only a count next to the row; on a line of its own it has room for its name.
    private var flag: some View {
        Button { start(.marked) } label: {
            HStack(spacing: Space.xs) {
                Image(systemName: "flag.fill")
                Text(isLarge ? "\(marked) cú đã đánh dấu" : "\(marked)").monospacedDigit()
            }
            .font(.subheadline.bold())
        }
        .buttonStyle(.secondary)
        .fixedSize(horizontal: !isLarge, vertical: false)
        .accessibilityLabel("Ghi kết quả \(marked) cú đã đánh dấu")
    }
}

extension RecordPrompt {
    /// `nil` when nothing is left to record.
    init?(_ model: ReviewModel, isMain: Bool = true, start: @escaping (OutcomeWalkView.Purpose) -> Void) {
        // Without its clip nobody can say what became of a stroke.
        guard model.bundle?.hasClips == true else { return nil }
        let forehands = OutcomeQueue.forehands(model.rows).count
        let marked = model.items.filter { $0.isMarked && $0.outcome == nil }.count
        guard forehands + marked > 0 else { return nil }
        self.init(forehands: forehands, marked: marked, isMain: isMain, start: start)
    }
}
