import SwiftUI

/// Missed strokes as dots in fives: full ones went out, hollow ones into the net.
@MainActor
struct DotPiles: View {
    let out: Int
    let net: Int
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: Space.l)) : AnyLayout(HStackLayout(alignment: .top, spacing: Space.page))
        layout {
            if out > 0 { pile(out, "ra ngoài", isHollow: false) }
            if net > 0 { pile(net, "lưới", isHollow: true) }
        }
    }

    private func pile(_ count: Int, _ name: String, isHollow: Bool) -> some View {
        VStack(alignment: .leading, spacing: 7) {
            Dots(count: count, isHollow: isHollow)
            Text("\(count)").font(.headline.monospacedDigit()) + Text(" " + name).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
        }
        .accessibilityElement(children: .combine)
    }
}

@MainActor
private struct Dots: View {
    let count: Int
    let isHollow: Bool
    private static let rows = 5
    private static let side: CGFloat = 10
    private static let step: CGFloat = 14

    var body: some View {
        let columns = (count + Self.rows - 1) / Self.rows
        Canvas { context, _ in
            for index in 0..<count {
                let corner = CGPoint(x: CGFloat(index / Self.rows) * Self.step, y: CGFloat(index % Self.rows) * Self.step)
                let box = CGRect(origin: corner, size: CGSize(width: Self.side, height: Self.side))
                if isHollow {
                    context.stroke(Path(ellipseIn: box.insetBy(dx: 1.5, dy: 1.5)), with: .color(Palette.coral), lineWidth: 3)
                } else {
                    context.fill(Path(ellipseIn: box), with: .color(Palette.coral))
                }
            }
        }
        .frame(width: CGFloat(columns) * Self.step - (Self.step - Self.side), height: CGFloat(min(count, Self.rows)) * Self.step - (Self.step - Self.side))
        .accessibilityHidden(true)
    }
}
