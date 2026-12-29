import SwiftUI
import TennisCore

/// "In or out?" for the stroke that a tap is for, with everything a thumb needs. Says nothing else about the stroke: its speed or place could sway the answer.
@MainActor
struct OutcomeQuestion: View {
    let item: StrokeItem
    /// The next stroke comes by itself.
    var tapsOnlyMisses = false
    /// Filmed from the net.
    var isLandingUnseen = false
    /// The stroke before the one on screen: its ball is known, that of the new one is not hit yet.
    var isLate = false
    /// The last tap; `nil` when there is nothing to take back.
    var undo: String?
    /// The result just tapped, or the one given before.
    let selected: ShotOutcome?
    let canGoBack: Bool
    let onResult: (ShotOutcome) -> Void
    let onBack: () -> Void
    let onRules: () -> Void
    let onUndo: () -> Void
    let onWrongKind: () -> Void
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        // Large text needs more than the screen.
        ViewThatFits(in: .vertical) {
            content
            ScrollView { content }
        }
    }

    private var content: some View {
        VStack(alignment: .leading, spacing: Space.m) {
            HStack(alignment: .firstTextBaseline, spacing: Space.s) {
                Text(question).font(.title2.bold()).lineLimit(typeSize.isAccessibilitySize ? nil : 1).minimumScaleFactor(0.7)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .accessibilityAddTraits(.isHeader)
                if item.isMarked { Image(systemName: "flag.fill").font(.footnote).accessibilityLabel("đã đánh dấu") }
                Text(Format.clock(item.minute * 60)).font(.footnote.weight(.medium).monospacedDigit()).foregroundStyle(Palette.faint)
                    .accessibilityLabel("lúc \(Format.clock(item.minute * 60))")
            }
            if isLandingUnseen {
                Text("Máy ở lưới, hình không thấy bóng rơi đâu. Không nhớ chắc thì bấm Không rõ.").font(.footnote).foregroundStyle(Palette.faint)
            }
            OutcomeButtons(arrangement: .grid, selected: selected, onTap: onResult)
            WalkUndo(text: undo, onUndo: onUndo)
            tools
        }
        .padding(.horizontal, Space.page)
        .padding(.top, Space.page)
        .padding(.bottom, Space.xs)
    }

    private var question: String {
        if isLate { return "Cú trước hỏng? Bấm lúc này" }
        if tapsOnlyMisses { return "Hỏng thì bấm, vào thì để yên" }
        switch item.kind {
        case .unknown, .none: return "Cú này vào hay hỏng?"
        case .overhead: return "Cú giao, đập này vào hay hỏng?"
        default: return "\(item.kind.title) này vào hay hỏng?"
        }
    }

    private var tools: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: Space.s) {
                back
                Spacer(minLength: 0)
                rules
                Spacer(minLength: 0)
                wrongKind
            }
            VStack(alignment: .leading, spacing: 0) { back; rules; wrongKind }
        }
    }

    private var back: some View {
        Button(action: onBack) {
            HStack(spacing: Space.xs) {
                Image(systemName: "chevron.left").fontWeight(.bold).accessibilityHidden(true)
                Text("Cú trước")
            }
        }
        .buttonStyle(.text(Palette.ink))
        .disabled(!canGoBack)
    }

    private var rules: some View {
        Button(action: onRules) { Text(OutcomeRules.short).font(.footnote.weight(.medium)) }
            .buttonStyle(.text(Palette.faint))
            .accessibilityHint(Text(OutcomeRules.title))
    }

    private var wrongKind: some View { Button("Sai loại cú", action: onWrongKind).buttonStyle(.text(Palette.accent)) }
}
