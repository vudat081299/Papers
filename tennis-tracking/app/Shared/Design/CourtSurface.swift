import SwiftUI
import TennisCore

/// The part of the court a drawing shows, in metres, and where each point lands. The net is up, like in the video.
struct CourtFrame: Equatable, Sendable {
    /// Metres from the near baseline; negative is behind it.
    var depth: ClosedRange<Double>
    /// Metres from the left doubles line.
    var across: ClosedRange<Double>

    /// The near half with room behind the baseline, where most strokes are hit.
    static let half = CourtFrame(depth: -5...(Court.length / 2 + 0.7), across: -1.6...(Court.width + 1.6))
    static let whole = CourtFrame(depth: -3...(Court.length + 3), across: -3...(Court.width + 3))

    var ratio: CGFloat { (across.upperBound - across.lowerBound) / (depth.upperBound - depth.lowerBound) }

    func metre(in size: CGSize) -> CGFloat { size.width / (across.upperBound - across.lowerBound) }

    func place(_ point: Point2, in size: CGSize) -> CGPoint {
        let metre = metre(in: size)
        return CGPoint(x: (point.y - across.lowerBound) * metre, y: (depth.upperBound - point.x) * metre)
    }

    func point(at location: CGPoint, in size: CGSize) -> Point2 {
        let metre = metre(in: size)
        return Point2(x: depth.upperBound - location.y / metre, y: across.lowerBound + location.x / metre)
    }

    /// A stroke outside the drawing is pinned to its edge, never dropped.
    func clamped(_ point: Point2, margin: Double = 0.4) -> Point2 {
        Point2(x: min(max(point.x, depth.lowerBound + margin), depth.upperBound - margin),
               y: min(max(point.y, across.lowerBound + margin), across.upperBound - margin))
    }
}

/// The one drawing of a tennis court in the app. `under` is painted below the lines, `over` above them.
/// When only one half is shown, the strip beyond the net is plain ground.
@MainActor
struct CourtSurface: View {
    typealias Paint = (inout GraphicsContext, CGSize) -> Void
    var frame: CourtFrame = .half
    var under: Paint = { _, _ in }
    var over: Paint = { _, _ in }

    var body: some View {
        Canvas { context, size in
            context.fill(Path(CGRect(origin: .zero, size: size)), with: .color(Palette.courtOutside))
            context.fill(Path(rect(Point2(x: Court.length, y: 0), Point2(x: 0, y: Court.width), size)), with: .color(Palette.courtInside))
            under(&context, size)
            var half = context
            if let beyond = beyondNet(size) {
                context.fill(Path(beyond), with: .color(Palette.courtOutside))
                context.fill(Path(beyond), with: .color(.black.opacity(0.2)))
                half.clip(to: Path(CGRect(x: 0, y: beyond.maxY, width: size.width, height: size.height - beyond.maxY)))
            }
            lines(&half, size)
            net(&context, size)
            over(&context, size)
        }
        .aspectRatio(frame.ratio, contentMode: .fit)
        .clipShape(RoundedRectangle(cornerRadius: Radius.court, style: .continuous))
    }

    private func beyondNet(_ size: CGSize) -> CGRect? {
        guard frame.depth.upperBound < Court.length else { return nil }
        let net = frame.place(Point2(x: Court.length / 2, y: 0), in: size).y
        return net > 0 ? CGRect(x: 0, y: 0, width: size.width, height: net) : nil
    }

    private func rect(_ topLeft: Point2, _ bottomRight: Point2, _ size: CGSize) -> CGRect {
        let (a, b) = (frame.place(topLeft, in: size), frame.place(bottomRight, in: size))
        return CGRect(x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y)
    }

    private func lines(_ context: inout GraphicsContext, _ size: CGSize) {
        let width = max(1, frame.metre(in: size) * 0.06)
        for (a, b) in Court.lines {
            let isBaseline = a.x == b.x && (a.x == 0 || a.x == Court.length)
            var path = Path()
            path.move(to: frame.place(a, in: size))
            path.addLine(to: frame.place(b, in: size))
            context.stroke(path, with: .color(.white.opacity(0.9)), style: StrokeStyle(lineWidth: isBaseline ? width * 1.6 : width, lineCap: .square))
        }
        var mark = Path()
        for (from, to) in [(0.0, 0.35), (Court.length, Court.length - 0.35)] {
            mark.move(to: frame.place(Point2(x: from, y: Court.width / 2), in: size))
            mark.addLine(to: frame.place(Point2(x: to, y: Court.width / 2), in: size))
        }
        context.stroke(mark, with: .color(.white.opacity(0.9)), lineWidth: width)
    }

    private func net(_ context: inout GraphicsContext, _ size: CGSize) {
        let (left, right) = (frame.place(Point2(x: Court.length / 2, y: -0.9), in: size), frame.place(Point2(x: Court.length / 2, y: Court.width + 0.9), in: size))
        let thickness = max(2, frame.metre(in: size) * 0.16)
        func band(_ y: CGFloat, _ color: Color) {
            context.fill(Path(roundedRect: CGRect(x: left.x, y: y, width: right.x - left.x, height: thickness), cornerRadius: thickness / 2), with: .color(color))
        }
        band(left.y + thickness * 0.4, .black.opacity(0.25))
        band(left.y - thickness / 2, .white)
    }
}

extension GraphicsContext {
    /// A stroke on the court, with a dark rim so neighbours stay apart.
    func draw(_ kind: StrokeKind, at centre: CGPoint, side: CGFloat) {
        let box = CGRect(x: centre.x - side / 2, y: centre.y - side / 2, width: side, height: side)
        let path = KindShape(kind: kind).path(in: box)
        stroke(path, with: .color(Palette.courtOutside), style: StrokeStyle(lineWidth: max(1.5, side * 0.34), lineJoin: .round))
        fill(path, with: .color(kind.colorOnCourt))
    }
}
