import SwiftUI
import TennisCore

/// One bar cut into parts, longest story in one line: strokes by kind, results of a session.
@MainActor
struct SplitBar: View {
    struct Part: Identifiable {
        let id: String
        let count: Int
        let color: Color
    }
    let parts: [Part]
    var height: CGFloat = 20

    var body: some View {
        let shown = parts.filter { $0.count > 0 }
        let total = CGFloat(max(1, shown.reduce(0) { $0 + $1.count }))
        GeometryReader { proxy in
            let room = proxy.size.width - CGFloat(max(0, shown.count - 1)) * 2
            HStack(spacing: 2) {
                ForEach(shown) { part in
                    part.color.frame(width: max(2, room * CGFloat(part.count) / total))
                }
            }
        }
        .frame(height: height)
        .background(Palette.sunken)
        .clipShape(RoundedRectangle(cornerRadius: min(Radius.bar, height / 2), style: .continuous))
        .accessibilityHidden(true)
    }

    static func kinds(_ tally: [StrokeKind: Int], height: CGFloat = 20) -> SplitBar {
        SplitBar(parts: (StrokeKind.playable + [.unknown]).map { Part(id: $0.rawValue, count: tally[$0] ?? 0, color: $0.color) }, height: height)
    }

    static func outcomes(_ tally: [ShotOutcome: Int], missing: Int, height: CGFloat = 20) -> SplitBar {
        SplitBar(parts: ShotOutcome.buttons.map { Part(id: $0.rawValue, count: tally[$0] ?? 0, color: $0.fill) }
            + [Part(id: "missing", count: missing, color: Palette.sunken)], height: height)
    }
}

/// A share of strokes: the number is the picture, the bar only compares it with the next one.
@MainActor
struct RateBar: View {
    let title: String
    let detail: String
    let share: Double
    var color: Color = ShotOutcome.net.fill

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            SideBySide {
                // One text, so that large letters flow on to the next line instead of standing in two narrow columns.
                Text(title).font(.subheadline.weight(.semibold)) + Text("  " + detail).font(.subheadline).foregroundStyle(Palette.faint)
            } trailing: {
                Text(Format.percent(share)).font(.title.bold().monospacedDigit()).fixedSize()
            }
            GeometryReader { proxy in
                RoundedRectangle(cornerRadius: Radius.bar, style: .continuous)
                    .fill(color)
                    .frame(width: max(4, proxy.size.width * min(1, max(0, share))))
            }
            .frame(height: 14)
            .background(Palette.sunken, in: RoundedRectangle(cornerRadius: Radius.bar, style: .continuous))
        }
        .accessibilityElement(children: .combine)
    }
}

/// How far a count is on its way to a goal.
@MainActor
struct GoalBar: View {
    let title: String
    let done: Int
    let goal: Int

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text(title)
                Spacer(minLength: Space.s)
                Text("\(done)/\(goal)").monospacedDigit().fixedSize()
            }
            .font(.footnote).foregroundStyle(Palette.faint)
            ProgressView(value: Double(min(done, goal)), total: Double(max(1, goal))).tint(Palette.accent)
        }
        .accessibilityElement(children: .combine)
    }
}
