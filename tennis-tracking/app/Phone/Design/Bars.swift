import SwiftUI
import TennisCore

/// How a part of a bar is painted. Stripes and an empty box tell results apart without colour.
struct Swatch: Equatable {
    enum Pattern { case plain, stripes, empty }
    let color: Color
    var pattern = Pattern.plain

    init(_ color: Color, _ pattern: Pattern = .plain) {
        self.color = color
        self.pattern = pattern
    }

    /// `nil`: not recorded.
    init(_ outcome: ShotOutcome?) {
        switch outcome {
        case .net: self.init(ShotOutcome.net.fill, .stripes)
        case .some(let outcome): self.init(outcome.fill)
        case nil: self.init(Palette.outline, .empty)
        }
    }
}

@MainActor
struct SwatchBox: View {
    let swatch: Swatch
    var radius: CGFloat = Radius.bar

    init(_ swatch: Swatch, radius: CGFloat = Radius.bar) {
        self.swatch = swatch
        self.radius = radius
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
        switch swatch.pattern {
        case .plain: shape.fill(swatch.color)
        case .stripes:
            Stripes().stroke(swatch.color, lineWidth: 3).background(Palette.coralSoft).clipShape(shape)
        case .empty: shape.strokeBorder(swatch.color, lineWidth: 1)
        }
    }
}

/// Rising lines, 7 points apart.
private struct Stripes: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        for start in stride(from: rect.minX - rect.height, through: rect.maxX, by: 7) {
            path.move(to: CGPoint(x: start, y: rect.maxY))
            path.addLine(to: CGPoint(x: start + rect.height, y: rect.minY))
        }
        return path
    }
}

/// One bar cut into parts: strokes by kind, results of a session.
@MainActor
struct SplitBar: View {
    struct Part: Identifiable {
        let id: String
        let count: Int
        let swatch: Swatch
    }
    let parts: [Part]
    var height: CGFloat = 14
    /// Counts stand inside the parts that have room for them.
    var showsCounts = false

    var body: some View {
        let shown = parts.filter { $0.count > 0 }
        let total = CGFloat(max(1, shown.reduce(0) { $0 + $1.count }))
        GeometryReader { proxy in
            let room = proxy.size.width - CGFloat(max(0, shown.count - 1)) * 2
            HStack(spacing: 2) {
                ForEach(shown) { part in
                    let width = max(3, room * CGFloat(part.count) / total)
                    SwatchBox(part.swatch, radius: min(Radius.bar, height / 2))
                        .overlay { if showsCounts, width > 26 { count(part) } }
                        .frame(width: width)
                }
            }
        }
        .frame(height: height)
        .accessibilityHidden(true)
    }

    private func count(_ part: Part) -> some View {
        Text("\(part.count)").font(.system(size: 12, weight: .semibold).monospacedDigit()).foregroundStyle(part.swatch.pattern == .plain ? Palette.onFill : Palette.ink)
            .padding(.horizontal, Space.xs)
            // Stripes run through the number otherwise.
            .background(part.swatch.pattern == .stripes ? Palette.background.opacity(0.9) : .clear, in: Capsule())
    }

    static func kinds(_ tally: [StrokeKind: Int], height: CGFloat = 14) -> SplitBar {
        SplitBar(parts: (StrokeKind.playable + [.unknown]).map { Part(id: $0.rawValue, count: tally[$0] ?? 0, swatch: Swatch($0.color)) }, height: height)
    }

    static func outcomes(_ tally: [ShotOutcome: Int], missing: Int) -> SplitBar {
        SplitBar(parts: ShotOutcome.buttons.map { Part(id: $0.rawValue, count: tally[$0] ?? 0, swatch: Swatch($0)) }
            + [Part(id: "missing", count: missing, swatch: Swatch(nil))], height: 26, showsCounts: true)
    }
}

/// A share of the whole width.
@MainActor
struct ShareBar: View {
    let share: Double
    var color: Color = Palette.jadeMid
    var height: CGFloat = 10

    var body: some View {
        GeometryReader { proxy in
            Capsule().fill(color).frame(width: max(height, proxy.size.width * min(1, max(0, share)))).opacity(share > 0 ? 1 : 0)
        }
        .frame(height: height)
        .background(Palette.sunken, in: Capsule())
        .accessibilityHidden(true)
    }
}

/// A share of strokes: the number is the picture, the bar only compares it with the next one.
@MainActor
struct RateBar: View {
    let title: String
    let detail: String
    let share: Double
    var color: Color = Palette.coral

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            SideBySide {
                // One text, so that large letters flow on to the next line instead of standing in two narrow columns.
                Text(title).font(.subheadline.weight(.semibold)) + Text("  " + detail).font(.subheadline).foregroundStyle(Palette.faint)
            } trailing: {
                Text(Format.percent(share)).font(.title2.bold().monospacedDigit()).fixedSize()
            }
            ShareBar(share: share, color: color)
        }
        .accessibilityElement(children: .combine)
    }
}

/// How far a count is on its way to a goal. Thin and grey: it must not look like one more rate.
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
            ShareBar(share: Double(done) / Double(max(1, goal)), color: Palette.faint, height: 4)
        }
        .accessibilityElement(children: .combine)
    }
}
