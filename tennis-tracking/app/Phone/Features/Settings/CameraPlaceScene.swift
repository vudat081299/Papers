import SwiftUI
import TennisCore

/// The court from above with the phone in its recommended place on the forehand side: behind the corner, 6 m from the baseline, or beside the net post.
@MainActor
struct CameraPlaceScene: View {
    let hand: Hand
    var place = CameraPlace.corner
    private var isRight: Bool { hand == .right }
    private var phone: Point2 {
        guard place == .net else { return Point2(x: -6, y: corner.y) }
        let eye = CourtGuide.atNet.eye
        return isRight ? Point2(x: eye.x, y: Court.width - eye.y) : eye
    }
    private var aim: Point2 { Point2(x: place == .net ? 0 : Court.length / 2, y: Court.width / 2) }
    private var corner: Point2 { Point2(x: 0, y: isRight ? Court.width : 0) }
    /// Degrees to each side: 0.5× behind a corner, 1× at the net.
    private var halfView: Double { place == .net ? 34 : 52 }
    private let player = Point2(x: -0.9, y: 4.6)

    var body: some View {
        GeometryReader { proxy in
            let frame = frame(filling: proxy.size)
            CourtSurface(frame: frame) { context, size in
                paintView(&context, frame, size)
            } over: { context, size in
                if place == .corner { paintDistance(&context, frame, size) }
                paintPhone(&context, frame, size)
                paintPlayer(&context, frame, size)
            }
        }
        .accessibilityElement()
        .accessibilityLabel("Mặt sân nhìn từ trên. " + (place == .corner
            ? "iPhone đứng sau \(isRight ? "góc phải" : "góc trái"), cách vạch cuối 6 mét, hướng vào giữa sân."
            : "iPhone đứng cạnh \(isRight ? "cột phải" : "cột trái") của lưới, cao 2 đến 3 mét, hướng về bạn ở vạch cuối."))
    }

    /// Always the same depth of court; a wider picture shows more ground on both sides.
    private func frame(filling size: CGSize) -> CourtFrame {
        let depth: ClosedRange<Double> = place == .net ? -2.5...13 : -8.5...7
        let ratio: Double = size.height > 0 ? Double(size.width / size.height) : 1.6
        let half: Double = (depth.upperBound - depth.lowerBound) * ratio / 2
        let middle: Double = Court.width / 2
        return CourtFrame(depth: depth, across: (middle - half)...(middle + half))
    }

    private func direction(_ frame: CourtFrame, _ size: CGSize) -> Angle {
        let from = frame.place(phone, in: size)
        let to = frame.place(aim, in: size)
        return .radians(Double(atan2(to.y - from.y, to.x - from.x)))
    }

    /// What the wide lens sees, the one the app starts with: the whole baseline is inside.
    private func paintView(_ context: inout GraphicsContext, _ frame: CourtFrame, _ size: CGSize) {
        let centre = frame.place(phone, in: size)
        let middle = direction(frame, size).degrees
        var cone = Path()
        cone.move(to: centre)
        cone.addArc(center: centre, radius: size.width * 2, startAngle: .degrees(middle - halfView), endAngle: .degrees(middle + halfView), clockwise: false)
        cone.closeSubpath()
        context.fill(cone, with: .color(Palette.jadeSoft.opacity(0.45)))
    }

    private func paintDistance(_ context: inout GraphicsContext, _ frame: CourtFrame, _ size: CGSize) {
        let (from, to) = (frame.place(corner, in: size), frame.place(phone, in: size))
        var line = Path()
        line.move(to: from)
        line.addLine(to: to)
        context.stroke(line, with: .color(Palette.accent), style: StrokeStyle(lineWidth: 2, dash: [5, 4]))
        let label = Text("6 m").font(.system(size: 15, weight: .bold)).foregroundStyle(Palette.accent)
        context.draw(label, at: CGPoint(x: from.x + (isRight ? 10 : -10), y: (from.y + to.y) / 2), anchor: isRight ? .leading : .trailing)
    }

    private func paintPhone(_ context: inout GraphicsContext, _ frame: CourtFrame, _ size: CGSize) {
        let centre = frame.place(phone, in: size)
        var turned = context
        turned.translateBy(x: centre.x, y: centre.y)
        turned.rotate(by: direction(frame, size))
        let body = Path(roundedRect: CGRect(x: -5, y: -14, width: 10, height: 28), cornerRadius: 3)
        turned.stroke(body, with: .color(Palette.background), lineWidth: 4)
        turned.fill(body, with: .color(Palette.accent))
        // Two short lines: beside the net there is no room for one long one.
        let lines: [String] = place == .net ? ["iPhone", "cao 2–3 m"] : ["iPhone"]
        for index in lines.indices {
            let label = Text(lines[index]).font(.system(size: 13, weight: .semibold)).foregroundStyle(Palette.ink)
            context.draw(label, at: CGPoint(x: centre.x + (isRight ? 18 : -18), y: centre.y + CGFloat(index) * 16), anchor: isRight ? .leading : .trailing)
        }
    }

    private func paintPlayer(_ context: inout GraphicsContext, _ frame: CourtFrame, _ size: CGSize) {
        let centre = frame.place(player, in: size)
        let dot = Path(ellipseIn: CGRect(x: centre.x - 7, y: centre.y - 7, width: 14, height: 14))
        context.stroke(dot, with: .color(Palette.background), lineWidth: 4)
        context.fill(dot, with: .color(Palette.coral))
        let label = Text("Bạn").font(.system(size: 13, weight: .semibold)).foregroundStyle(Palette.ink)
        // Beside the dot: below it the picture may end.
        context.draw(label, at: CGPoint(x: centre.x + 13, y: centre.y), anchor: .leading)
    }
}
