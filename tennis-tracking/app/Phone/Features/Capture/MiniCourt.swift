import SwiftUI
import TennisCore

/// The court seen from above, turned so that left and right are as in the picture: which crossing comes next, which are done. A tap chooses another one.
@MainActor
struct MiniCourt: View {
    var place = CameraPlace.corner
    let done: Set<String>
    let target: String
    /// Fits the others worst: it needs another tap.
    var worst: String?
    /// Squares the camera can see, when known.
    var visible: [Point2] = []
    let onPick: (String) -> Void
    private let frame = CourtFrame.whole

    var body: some View {
        CourtSurface(frame: frame, under: { context, size in shade(&context, size) }, over: { context, size in
            highlight(&context, size)
            dots(&context, size)
        })
        .overlay {
            GeometryReader { proxy in
                Color.clear.contentShape(Rectangle()).onTapGesture { location in
                    if let nearest = nearest(to: location, in: proxy.size) { onPick(nearest) }
                }
            }
        }
        .accessibilityRepresentation {
            Picker("Điểm đang chạm", selection: Binding(get: { target }, set: { onPick($0) })) {
                ForEach(place.crossings, id: \.self) { name in
                    Text(CourtNames.title(name, from: place) + (name == worst ? ", lệch nhiều nhất" : done.contains(name) ? ", đã chạm" : "")).tag(name)
                }
            }
        }
    }

    /// The phone at the net looks the other way. Turned around, a court looks the same.
    private func shown(_ point: Point2) -> Point2 { place == .corner ? point : Point2(x: Court.length - point.x, y: Court.width - point.y) }

    private var crossings: [(name: String, position: Point2)] {
        place.crossings.compactMap { name in Court.position(named: name).map { (name, shown($0)) } }
    }

    private func nearest(to location: CGPoint, in size: CGSize) -> String? {
        func distance(_ point: Point2) -> CGFloat {
            let place = frame.place(point, in: size)
            return hypot(place.x - location.x, place.y - location.y)
        }
        return crossings.min { distance($0.position) < distance($1.position) }?.name
    }

    private func shade(_ context: inout GraphicsContext, _ size: CGSize) {
        let side = frame.metre(in: size)
        for cell in visible.map(shown) {
            let corner = frame.place(Point2(x: cell.x + 0.5, y: cell.y - 0.5), in: size)
            context.fill(Path(CGRect(x: corner.x, y: corner.y, width: side, height: side)), with: .color(.white.opacity(0.14)))
        }
    }

    /// The two lines that cross at the point, because a name like "biên đơn" is easy to mix up.
    private func highlight(_ context: inout GraphicsContext, _ size: CGSize) {
        guard let point = Court.position(named: target).map(shown) else { return }
        var path = Path()
        for (a, b) in Court.lines where Self.runs(a, b, through: point) {
            path.move(to: frame.place(a, in: size))
            path.addLine(to: frame.place(b, in: size))
        }
        context.stroke(path, with: .color(Palette.ball), style: StrokeStyle(lineWidth: 2.5, lineCap: .round))
    }

    private static func runs(_ a: Point2, _ b: Point2, through point: Point2) -> Bool {
        let isAlong = a.y == b.y && point.y == a.y && point.x >= min(a.x, b.x) && point.x <= max(a.x, b.x)
        let isAcross = a.x == b.x && point.x == a.x && point.y >= min(a.y, b.y) && point.y <= max(a.y, b.y)
        return isAlong || isAcross
    }

    private func dots(_ context: inout GraphicsContext, _ size: CGSize) {
        // The singles and doubles lines are 1.4 m apart; their marks must not touch.
        let radius: CGFloat = min(6, frame.metre(in: size) * 0.6)
        for point in crossings where point.name != target {
            let centre = frame.place(point.position, in: size)
            let isDone = done.contains(point.name)
            if point.name == worst {
                circle(&context, centre, radius * 1.4, Palette.danger)
                context.draw(Text("!").font(.system(size: radius * 2.2, weight: .heavy)).foregroundStyle(Palette.onAccent), at: centre)
                continue
            }
            circle(&context, centre, isDone ? radius : radius * 0.7, isDone ? Palette.good : .white.opacity(0.5))
            if isDone { tick(&context, centre, radius) }
        }
        guard let point = Court.position(named: target).map(shown) else { return }
        let centre = frame.place(point, in: size)
        circle(&context, centre, 11, .black.opacity(0.55))
        circle(&context, centre, 7, Palette.ball)
        let ring = Path(ellipseIn: CGRect(x: centre.x - 11, y: centre.y - 11, width: 22, height: 22))
        context.stroke(ring, with: .color(Palette.ball), lineWidth: 2)
    }

    private func circle(_ context: inout GraphicsContext, _ centre: CGPoint, _ radius: CGFloat, _ color: Color) {
        let box = CGRect(x: centre.x - radius, y: centre.y - radius, width: radius * 2, height: radius * 2)
        context.fill(Path(ellipseIn: box), with: .color(color))
    }

    private func tick(_ context: inout GraphicsContext, _ centre: CGPoint, _ radius: CGFloat) {
        var path = Path()
        path.move(to: CGPoint(x: centre.x - radius * 0.48, y: centre.y + radius * 0.04))
        path.addLine(to: CGPoint(x: centre.x - radius * 0.12, y: centre.y + radius * 0.4))
        path.addLine(to: CGPoint(x: centre.x + radius * 0.52, y: centre.y - radius * 0.36))
        context.stroke(path, with: .color(Palette.onBall), style: StrokeStyle(lineWidth: radius * 0.28, lineCap: .round, lineJoin: .round))
    }
}
