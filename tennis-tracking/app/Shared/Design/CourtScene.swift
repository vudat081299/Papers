import SwiftUI

/// The court seen by a player behind the baseline, with a ball: the picture of the app icon, for the introduction and empty screens.
@MainActor
struct CourtScene: View {
    var ball: UnitPoint? = UnitPoint(x: 0.63, y: 0.62)

    private typealias Spot = (side: Double, depth: Double)
    private static let lines: [(Spot, Spot)] = [
        ((-1, 0), (-1, 1)), ((1, 0), (1, 1)), ((-0.75, 0), (-0.75, 1)), ((0.75, 0), (0.75, 1)), ((-0.75, 0.5), (0.75, 0.5)), ((0, 0.5), (0, 1)),
    ]

    var body: some View {
        Canvas { context, size in
            context.fill(Path(CGRect(origin: .zero, size: size)), with: .color(Palette.courtOutside))
            context.fill(polygon([(-1, 0), (1, 0), (1, 1), (-1, 1)], size), with: .color(Palette.courtInside))
            let line = max(1.5, size.height * 0.014)
            for (a, b) in Self.lines {
                var path = Path()
                path.move(to: place(a.side, a.depth, size))
                path.addLine(to: place(b.side, b.depth, size))
                context.stroke(path, with: .color(.white.opacity(0.9)), lineWidth: line)
            }
            let (left, right) = (place(-1.12, 1, size), place(1.12, 1, size))
            context.fill(Path(roundedRect: CGRect(x: left.x, y: left.y - line * 1.4, width: right.x - left.x, height: line * 2), cornerRadius: line), with: .color(.white))
            if let ball { draw(ball: CGPoint(x: ball.x * size.width, y: ball.y * size.height), radius: size.height * 0.15, in: &context) }
        }
        .clipShape(RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
        .accessibilityHidden(true)
    }

    /// `side` runs from the left doubles line (-1) to the right one (1), `depth` from the baseline (0) to the net (1).
    private func place(_ side: Double, _ depth: Double, _ size: CGSize) -> CGPoint {
        let scale = 1 / (1 + 1.15 * depth)
        let (near, horizon) = (1.02, -0.3)
        let x: Double = size.width / 2 + side * scale * size.height * 0.95
        let y: Double = size.height * (horizon + (near - horizon) * scale)
        return CGPoint(x: x, y: y)
    }

    private func polygon(_ corners: [Spot], _ size: CGSize) -> Path {
        Path { path in
            path.addLines(corners.map { place($0.side, $0.depth, size) })
            path.closeSubpath()
        }
    }

    private func draw(ball centre: CGPoint, radius: CGFloat, in context: inout GraphicsContext) {
        let shadow = CGRect(x: centre.x - radius * 0.9, y: centre.y + radius * 0.86, width: radius * 1.8, height: radius * 0.34)
        context.fill(Path(ellipseIn: shadow), with: .color(.black.opacity(0.22)))
        let disc = Path(ellipseIn: CGRect(x: centre.x - radius, y: centre.y - radius, width: radius * 2, height: radius * 2))
        context.fill(disc, with: .color(Palette.ball))
        var seams = context
        seams.clip(to: disc)
        for side in [-1.0, 1.0] {
            let seam = CGRect(x: centre.x + side * radius * 1.35 - radius, y: centre.y + side * radius * 0.25 - radius, width: radius * 2, height: radius * 2)
            seams.stroke(Path(ellipseIn: seam), with: .color(.white), lineWidth: radius * 0.14)
        }
    }
}
