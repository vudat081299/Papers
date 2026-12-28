import SwiftUI
import TennisCore

/// "In or out?" for one stroke, with everything a thumb needs. Says nothing else about the stroke: its speed or place could sway the answer.
@MainActor
struct OutcomeQuestion: View {
    let item: StrokeItem
    /// The result just tapped, or the one given before.
    let selected: ShotOutcome?
    let canGoBack: Bool
    let onResult: (ShotOutcome) -> Void
    let onBack: () -> Void
    let onRules: () -> Void
    /// `nil`: not a stroke at all.
    let onKind: (StrokeKind?) -> Void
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
            OutcomeButtons(arrangement: .grid, selected: selected, onTap: onResult)
            tools
        }
        .padding(.horizontal, Space.page)
        .padding(.top, Space.page)
        .padding(.bottom, Space.xs)
    }

    private var question: String {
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

    private var wrongKind: some View { KindMenu(title: "Sai loại cú", current: item.kind, onReject: { onKind(nil) }, onPick: onKind) }
}
