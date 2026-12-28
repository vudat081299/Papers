import SwiftUI
import TennisCore

@MainActor
struct AnswerCard: View {
    struct Action {
        let title: String
        /// Next to “Cách tính”.
        let short: String
        let run: () -> Void
    }

    let answer: any Answer
    /// The filled button of the screen while strokes are missing, a line of text once there is an answer.
    var action: Action?
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        CardFrame(answer.question) {
            CardPart { result }
            CardPart(spacing: Space.s) {
                ForEach(answer.cautions, id: \.self) { Text($0).font(.footnote).foregroundStyle(Palette.faint) }
                footer
            }
        }
    }

    @ViewBuilder private var result: some View {
        Verdict(answer.headline, symbol: answer.symbol, tint: tint)
        ForEach(answer.rates) { rate in
            RateBar(title: rate.title, detail: "\(rate.strokes)\u{00A0}cú", share: rate.share, color: Self.color(rate))
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(rate.spoken)
        }
        if let note = answer.note { Text(note).font(.subheadline) }
        ForEach(answer.goals) { GoalBar(title: $0.title, done: $0.done, goal: $0.goal) }
        if let action, needsStrokes { Button(action.title, action: action.run).buttonStyle(.primary) }
    }

    private var needsStrokes: Bool { answer.state == .waiting || answer.state == .unclear }

    private var footer: some View {
        let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: 0)) : AnyLayout(HStackLayout(spacing: Space.m))
        return layout {
            MoreText([answer.detail])
            if let action, !needsStrokes {
                Spacer(minLength: 0)
                Button(action.short, action: action.run).buttonStyle(.text).tightTouch().accessibilityLabel(action.title)
            }
        }
    }

    private static func color(_ rate: AnswerRate) -> Color {
        if rate.isReference { return Palette.courtLine }
        return rate.measure == .missed ? Palette.coral : Palette.jadeMid
    }

    private var tint: Color {
        switch answer.state {
        case .found: return Palette.good
        case .noDifference: return Palette.accent
        case .unclear, .waiting: return Palette.faint
        }
    }
}
