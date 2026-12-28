import SwiftUI
import TennisCore

/// The court from above with the phone in its recommended place: behind a corner, 6 m from the baseline, turned to the middle.
@MainActor
struct CameraPlaceScene: View {
    private let frame = CourtFrame(depth: -8.5...7, across: -6.9...17.9)
    private let phone = Point2(x: -6, y: Court.width)
    private let corner = Point2(x: 0, y: Court.width)
    private let halfView = 52.0
    private let player = Point2(x: -0.9, y: 4.6)

    var body: some View {
        CourtSurface(frame: frame) { context, size in
            paintView(&context, size)
        } over: { context, size in
            paintDistance(&context, size)
            paintPhone(&context, size)
            paintPlayer(&context, size)
        }
        .accessibilityElement()
        .accessibilityLabel("Mặt sân nhìn từ trên. iPhone đứng sau góc sân, cách vạch cuối 6 mét, hướng vào giữa sân.")
    }

    private func direction(_ size: CGSize) -> Angle {
        let from = frame.place(phone, in: size)
        let to = frame.place(Point2(x: Court.length / 2, y: Court.width / 2), in: size)
        return .radians(Double(atan2(to.y - from.y, to.x - from.x)))
    }

    /// What the wide lens sees, the one the app starts with: the whole baseline is inside.
    private func paintView(_ context: inout GraphicsContext, _ size: CGSize) {
        let centre = frame.place(phone, in: size)
        let middle = direction(size).degrees
        var cone = Path()
        cone.move(to: centre)
        cone.addArc(center: centre, radius: size.width * 2, startAngle: .degrees(middle - halfView), endAngle: .degrees(middle + halfView), clockwise: false)
        cone.closeSubpath()
        context.fill(cone, with: .color(Palette.ball.opacity(0.2)))
    }

    private func paintDistance(_ context: inout GraphicsContext, _ size: CGSize) {
        let (from, to) = (frame.place(corner, in: size), frame.place(phone, in: size))
        var line = Path()
        line.move(to: from)
        line.addLine(to: to)
        context.stroke(line, with: .color(Palette.ball), style: StrokeStyle(lineWidth: 2, dash: [5, 4]))
        let label = Text("6 m").font(.system(size: 15, weight: .bold)).foregroundStyle(Palette.ball)
        context.draw(label, at: CGPoint(x: from.x + 10, y: (from.y + to.y) / 2), anchor: .leading)
    }

    private func paintPhone(_ context: inout GraphicsContext, _ size: CGSize) {
        let centre = frame.place(phone, in: size)
        var turned = context
        turned.translateBy(x: centre.x, y: centre.y)
        turned.rotate(by: direction(size))
        let body = Path(roundedRect: CGRect(x: -5, y: -14, width: 10, height: 28), cornerRadius: 3)
        turned.stroke(body, with: .color(Palette.courtOutside), lineWidth: 4)
        turned.fill(body, with: .color(Palette.ball))
    }

    private func paintPlayer(_ context: inout GraphicsContext, _ size: CGSize) {
        let centre = frame.place(player, in: size)
        let dot = Path(ellipseIn: CGRect(x: centre.x - 7, y: centre.y - 7, width: 14, height: 14))
        context.stroke(dot, with: .color(Palette.courtOutside), lineWidth: 4)
        context.fill(dot, with: .color(.white))
        let label = Text("Bạn").font(.system(size: 13, weight: .semibold)).foregroundStyle(.white)
        context.draw(label, at: CGPoint(x: centre.x, y: centre.y + 18))
    }
}
