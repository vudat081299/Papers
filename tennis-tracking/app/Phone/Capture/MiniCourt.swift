import SwiftUI
import TennisCore

/// A small court seen from above, near end at the bottom, to show which crossing to tap.
@MainActor
struct MiniCourt: View {
    let done: Set<String>
    let target: String
    /// Squares the camera can see, when known.
    var visible: [Point2] = []
    let onPick: (String) -> Void
    private let margin = 3.0

    var body: some View {
        Canvas { context, size in
            for cell in visible {
                let a = place(Point2(x: cell.x + 0.5, y: cell.y - 0.5), size)
                let b = place(Point2(x: cell.x - 0.5, y: cell.y + 0.5), size)
                context.fill(Path(CGRect(x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y)), with: .color(.green.opacity(0.25)))
            }
            var lines = Path()
            for (a, b) in Court.lines {
                lines.move(to: place(a, size))
                lines.addLine(to: place(b, size))
            }
            context.stroke(lines, with: .color(.secondary), lineWidth: 1)
            for point in Court.points {
                let isTarget = point.name == target
                let radius: CGFloat = isTarget ? 7 : 4
                let centre = place(point.position, size)
                let dot = Path(ellipseIn: CGRect(x: centre.x - radius, y: centre.y - radius, width: radius * 2, height: radius * 2))
                context.fill(dot, with: .color(isTarget ? .yellow : done.contains(point.name) ? .green : .secondary))
                if isTarget { context.stroke(dot, with: .color(.primary), lineWidth: 1.5) }
            }
        }
        .aspectRatio((Court.width + 2 * margin) / (Court.length + 2 * margin), contentMode: .fit)
        .overlay {
            GeometryReader { proxy in
                Color.clear.contentShape(Rectangle()).onTapGesture { location in
                    let nearest = Court.points.min {
                        distance(place($0.position, proxy.size), location) < distance(place($1.position, proxy.size), location)
                    }
                    if let nearest { onPick(nearest.name) }
                }
            }
        }
        .accessibilityHidden(true)
    }

    private func place(_ p: Point2, _ size: CGSize) -> CGPoint {
        CGPoint(x: (p.y + margin) / (Court.width + 2 * margin) * size.width,
                y: (Court.length + margin - p.x) / (Court.length + 2 * margin) * size.height)
    }

    private func distance(_ a: CGPoint, _ b: CGPoint) -> CGFloat { hypot(a.x - b.x, a.y - b.y) }
}
