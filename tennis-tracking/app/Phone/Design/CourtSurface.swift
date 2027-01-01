import SwiftUI
import TennisCore

/// The court from above: thin lines on a pale floor, so that what is painted on it stands out.
/// `under` is painted below the lines, `over` above them. When only one half is shown, nothing is drawn beyond the net.
@MainActor
struct CourtSurface: View {
    typealias Paint = (inout GraphicsContext, CGSize) -> Void
    let frame: CourtFrame
    var under: Paint = { _, _ in }
    var over: Paint = { _, _ in }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: Radius.court, style: .continuous)
        drawing.background(Palette.background).clipShape(shape).overlay { shape.strokeBorder(Palette.line, lineWidth: 1) }
    }

    private var drawing: some View {
        Canvas { context, size in
            let end = min(frame.depth.upperBound, frame.depth.upperBound < Court.length ? Court.length / 2 : Court.length)
            context.fill(Path(frame.rect(Point2(x: end, y: 0), Point2(x: 0, y: Court.width), in: size)), with: .color(Palette.courtFloor))
            under(&context, size)
            var near = context
            near.clip(to: Path(frame.rect(Point2(x: end, y: frame.across.lowerBound), Point2(x: frame.depth.lowerBound, y: frame.across.upperBound), in: size)))
            lines(&near, size)
            net(&context, size)
            over(&context, size)
        }
        .aspectRatio(frame.ratio, contentMode: .fit)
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
        let thickness = max(2, frame.metre(in: size) * 0.14)
        let band = frame.rect(Point2(x: Court.length / 2, y: -0.9), Point2(x: Court.length / 2, y: Court.width + 0.9), in: size)
            .insetBy(dx: frame.isOnItsSide ? -thickness / 2 : 0, dy: frame.isOnItsSide ? 0 : -thickness / 2)
        context.fill(Path(roundedRect: band, cornerRadius: thickness / 2), with: .color(Palette.net))
    }
}
