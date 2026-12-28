import SwiftUI
import TennisCore

/// One shape for each kind of stroke: circle, square, diamond, triangle, star; a ring when the kind is not known.
struct KindShape: Shape {
    let kind: StrokeKind

    func path(in rect: CGRect) -> Path {
        let side = min(rect.width, rect.height)
        let box = CGRect(x: rect.midX - side / 2, y: rect.midY - side / 2, width: side, height: side)
        switch kind {
        case .forehand: return Path(ellipseIn: box)
        case .backhand: return Path(roundedRect: box.insetBy(dx: side * 0.06, dy: side * 0.06), cornerRadius: side * 0.12)
        case .forehandVolley: return polygon(in: box, corners: 4, inner: nil, turn: 0)
        case .backhandVolley: return polygon(in: box, corners: 3, inner: nil, turn: .pi)
        case .overhead: return polygon(in: box.insetBy(dx: -side * 0.1, dy: -side * 0.1), corners: 5, inner: 0.45, turn: 0)
        case .none, .unknown: return Path(ellipseIn: box.insetBy(dx: side * 0.1, dy: side * 0.1)).strokedPath(StrokeStyle(lineWidth: side * 0.2))
        }
    }

    /// First corner at the top. `inner` pulls in a point between two corners, which makes a star.
    private func polygon(in box: CGRect, corners: Int, inner: Double?, turn: Double) -> Path {
        let steps = inner == nil ? corners : corners * 2
        let points = (0..<steps).map { step -> CGPoint in
            let share: Double = Double(step) / Double(steps)
            let angle: Double = turn - Double.pi / 2 + share * 2 * Double.pi
            let pull: Double = step.isMultiple(of: 2) ? 1 : inner ?? 1
            let radius: Double = Double(box.width) / 2 * pull
            let across: CGFloat = CGFloat(cos(angle) * radius)
            let down: CGFloat = CGFloat(sin(angle) * radius)
            return CGPoint(x: box.midX + across, y: box.midY + down)
        }
        return Path { path in
            path.addLines(points)
            path.closeSubpath()
        }
    }
}

@MainActor
struct KindMark: View {
    let kind: StrokeKind
    @ScaledMetric private var side: CGFloat

    init(_ kind: StrokeKind, side: CGFloat = 12) {
        self.kind = kind
        _side = ScaledMetric(wrappedValue: side, relativeTo: .body)
    }

    var body: some View {
        KindShape(kind: kind).fill(kind.color).frame(width: side, height: side).accessibilityHidden(true)
    }
}
