import SwiftUI
import TennisCore

/// The still picture of the court: hold and drag to aim through the loupe, let go to place the point.
@MainActor
struct TapPicture: View {
    let image: CGImage
    let model: CalibrationModel
    @GestureState private var finger: CGPoint?

    var body: some View {
        GeometryReader { proxy in
            let scale = proxy.size.width / CGFloat(image.width)
            ZStack(alignment: .topLeading) {
                Image(decorative: image, scale: 1).resizable()
                // Lines through a few points can run anywhere, which looks like a wrong tap.
                if model.fit != nil, let solution = model.solution {
                    CourtLines(lines: CourtLines.projected(solution.homography, width: model.width, height: model.height))
                }
                ForEach(model.points, id: \.name) { point in
                    TapMark(isTarget: point.name == model.target, isOff: point.name == model.worst)
                        .opacity(model.old.contains(point.name) && point.name != model.target ? 0.5 : 1)
                        .position(x: point.px * scale, y: point.py * scale)
                }
                if let finger { loupe(finger, scale, proxy.size) }
            }
            .contentShape(Rectangle())
            .gesture(DragGesture(minimumDistance: 0)
                .updating($finger) { value, finger, _ in finger = clamp(value.location, proxy.size) }
                .onEnded { value in
                    let location = clamp(value.location, proxy.size)
                    model.place(x: location.x / scale, y: location.y / scale)
                    UISelectionFeedbackGenerator().selectionChanged()
                })
        }
        .aspectRatio(CGFloat(image.width) / CGFloat(image.height), contentMode: .fit)
        .clipShape(RoundedRectangle(cornerRadius: Radius.court, style: .continuous))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Ảnh sân để chạm giao điểm. Đang chờ: \(model.title(model.target))")
        .accessibilityHint("Giữ và kéo để ngắm bằng kính phóng, thả tay để đặt điểm")
    }

    /// On the other side of the picture, so the finger never covers it.
    private func loupe(_ finger: CGPoint, _ scale: CGFloat, _ size: CGSize) -> some View {
        Loupe(image: image, center: CGPoint(x: finger.x / scale, y: finger.y / scale))
            .position(x: finger.x < size.width / 2 ? size.width - 80 : 80, y: 80)
    }

    private func clamp(_ point: CGPoint, _ size: CGSize) -> CGPoint {
        CGPoint(x: min(max(0, point.x), size.width), y: min(max(0, point.y), size.height))
    }
}

private struct TapMark: View {
    let isTarget: Bool
    /// Fits the other points worst.
    let isOff: Bool

    var body: some View {
        let color = isOff ? Palette.danger : isTarget ? Palette.ball : .white
        Circle()
            .strokeBorder(color, lineWidth: isOff ? 3 : 2)
            .background(Circle().fill(.black.opacity(0.35)))
            .frame(width: isTarget ? 24 : 18, height: isTarget ? 24 : 18)
            .overlay(Circle().fill(color).frame(width: 3, height: 3))
    }
}
