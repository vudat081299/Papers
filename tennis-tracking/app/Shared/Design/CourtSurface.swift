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

/// The one drawing of a tennis court in the app: thin lines on a pale floor, so that what is painted on it stands out.
/// `under` is painted below the lines, `over` above them. When only one half is shown, nothing is drawn beyond the net.
@MainActor
struct CourtSurface: View {
    typealias Paint = (inout GraphicsContext, CGSize) -> Void
    var frame: CourtFrame = .half
    /// Inside a card the drawing stands on the ground of its `FigurePart`; elsewhere it brings its own, with an edge.
    var isPlain = false
    var under: Paint = { _, _ in }
    var over: Paint = { _, _ in }

    var body: some View {
        if isPlain { drawing } else {
            let shape = RoundedRectangle(cornerRadius: Radius.court, style: .continuous)
            drawing.background(FigureGround()).clipShape(shape).overlay { shape.strokeBorder(Palette.line, lineWidth: 1) }
        }
    }

    private var drawing: some View {
        Canvas { context, size in
            let end = min(frame.depth.upperBound, frame.depth.upperBound < Court.length ? Court.length / 2 : Court.length)
            let floor = rect(Point2(x: end, y: 0), Point2(x: 0, y: Court.width), size)
            context.fill(Path(floor), with: .color(Palette.courtFloor))
            under(&context, size)
            var near = context
            near.clip(to: Path(CGRect(x: 0, y: floor.minY, width: size.width, height: size.height - floor.minY)))
            lines(&near, size)
            net(&context, size)
            over(&context, size)
        }
        .aspectRatio(frame.ratio, contentMode: .fit)
    }

    private func rect(_ topLeft: Point2, _ bottomRight: Point2, _ size: CGSize) -> CGRect {
        let (a, b) = (frame.place(topLeft, in: size), frame.place(bottomRight, in: size))
        return CGRect(x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y)
    }

    private func lines(_ context: inout GraphicsContext, _ size: CGSize) {
        let width = max(1, frame.metre(in: size) * 0.05)
        for (a, b) in Court.lines {
            let isBaseline = a.x == b.x && (a.x == 0 || a.x == Court.length)
            var path = Path()
            path.move(to: frame.place(a, in: size))
            path.addLine(to: frame.place(b, in: size))
            context.stroke(path, with: .color(Palette.courtLine), style: StrokeStyle(lineWidth: isBaseline ? width * 1.6 : width, lineCap: .square))
        }
        var mark = Path()
        for (from, to) in [(0.0, 0.35), (Court.length, Court.length - 0.35)] {
            mark.move(to: frame.place(Point2(x: from, y: Court.width / 2), in: size))
            mark.addLine(to: frame.place(Point2(x: to, y: Court.width / 2), in: size))
        }
        context.stroke(mark, with: .color(Palette.courtLine), lineWidth: width)
    }

    private func net(_ context: inout GraphicsContext, _ size: CGSize) {
        let (left, right) = (frame.place(Point2(x: Court.length / 2, y: -0.9), in: size), frame.place(Point2(x: Court.length / 2, y: Court.width + 0.9), in: size))
        let thickness = max(2, frame.metre(in: size) * 0.14)
        let band = CGRect(x: left.x, y: left.y - thickness / 2, width: right.x - left.x, height: thickness)
        context.fill(Path(roundedRect: band, cornerRadius: thickness / 2), with: .color(Palette.net))
    }
}

/// The ground under every drawing and chart.
struct FigureGround: View {
    var body: some View { LinearGradient(colors: [Palette.figure, Palette.figureEnd], startPoint: .top, endPoint: .bottom) }
}

extension GraphicsContext {
    /// A stroke on the court, with a rim in the colour of the ground so neighbours stay apart.
    func draw(_ kind: StrokeKind, at centre: CGPoint, side: CGFloat) {
        let box = CGRect(x: centre.x - side / 2, y: centre.y - side / 2, width: side, height: side)
        let path = KindShape(kind: kind).path(in: box)
        stroke(path, with: .color(Palette.figure), style: StrokeStyle(lineWidth: max(1.5, side * 0.3), lineJoin: .round))
        fill(path, with: .color(kind.color))
    }
}
