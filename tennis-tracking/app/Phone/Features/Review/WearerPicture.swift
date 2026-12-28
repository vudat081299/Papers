import SwiftUI

/// The whole frame with everyone on it numbered from left to right. Two fingers bring a small player closer.
@MainActor
struct WearerPicture: View {
    private struct Pinch: Equatable {
        var factor: CGFloat = 1
        var point = CGPoint.zero
    }

    let pick: WearerPick
    @State private var zoom = PictureZoom()
    @GestureState private var pinch = Pinch()
    @GestureState private var pan = CGSize.zero

    var body: some View {
        if let still = pick.still { picture(still.image) } else { placeholder }
    }

    private func picture(_ image: CGImage) -> some View {
        GeometryReader { proxy in
            let size = proxy.size
            let shown = zoom.moved(by: pan, in: size).pinched(by: pinch.factor, at: pinch.point, in: size)
            let scale = size.width / CGFloat(image.width)
            ZStack(alignment: .topLeading) {
                Image(decorative: image, scale: 1).resizable().scaleEffect(shown.scale).offset(shown.offset)
                // Drawn over the enlarged picture, so that lines and numbers keep their size.
                ForEach(Array(pick.leftToRight.enumerated()), id: \.offset) { index, box in
                    let centre = shown.shown(CGPoint(x: box.midX * scale, y: box.midY * scale), in: size)
                    frame(index + 1, box, scale * shown.scale).position(centre)
                }
                if let chosen = pick.chosen {
                    let foot = shown.shown(CGPoint(x: chosen.x * scale, y: chosen.y * scale), in: size)
                    arrow.position(x: foot.x, y: foot.y + 16)
                }
            }
            .contentShape(Rectangle())
            .gesture(dragging(in: size), including: zoom.isOn ? .all : .subviews)
            .simultaneousGesture(pinching(in: size))
            .onTapGesture { place in
                let source = zoom.source(of: place, in: size)
                pick.tap(CGPoint(x: source.x / scale, y: source.y / scale), slack: 22 / (scale * zoom.scale))
            }
        }
        .aspectRatio(CGFloat(image.width) / CGFloat(image.height), contentMode: .fit)
        .clipped()
        // Another moment of the video begins with the whole frame.
        .onChange(of: pick.time) { zoom = PictureZoom() }
    }

    private var placeholder: some View {
        Group {
            if pick.stage == .failed {
                Text("Không đọc được hình ở lúc này. Thử tiến hoặc lùi vài giây.")
                    .font(.subheadline).multilineTextAlignment(.center).foregroundStyle(.white).padding(Space.l)
            } else {
                ProgressView().tint(.white)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .aspectRatio(16 / 9, contentMode: .fit)
    }

    private func pinching(in size: CGSize) -> some Gesture {
        MagnifyGesture()
            .updating($pinch) { value, state, _ in state = Pinch(factor: value.magnification, point: Self.fromCentre(value.startLocation, size)) }
            .onEnded { value in zoom = zoom.pinched(by: value.magnification, at: Self.fromCentre(value.startLocation, size), in: size) }
    }

    private func dragging(in size: CGSize) -> some Gesture {
        DragGesture()
            .updating($pan) { value, state, _ in state = value.translation }
            .onEnded { value in zoom = zoom.moved(by: value.translation, in: size) }
    }

    private static func fromCentre(_ point: CGPoint, _ size: CGSize) -> CGPoint { CGPoint(x: point.x - size.width / 2, y: point.y - size.height / 2) }

    /// Never smaller than a finger, however far away the player is.
    private func frame(_ number: Int, _ box: CGRect, _ scale: CGFloat) -> some View {
        let isChosen = pick.chosen == WearerPick.foot(box)
        let shape = RoundedRectangle(cornerRadius: Radius.bar, style: .continuous)
        return shape
            .strokeBorder(.black.opacity(0.4), lineWidth: isChosen ? 6 : 4)
            .overlay { shape.strokeBorder(isChosen ? Palette.ball : .white, lineWidth: isChosen ? 4 : 2) }
            .overlay(alignment: .top) { PersonNumber(number: number, isChosen: isChosen).offset(y: -26) }
            .frame(width: max(26, box.width * scale + 10), height: max(Touch.small, box.height * scale + 10))
            .accessibilityHidden(true)
    }

    private var arrow: some View {
        Image(systemName: "arrowtriangle.up.fill")
            .font(.title3)
            .foregroundStyle(Palette.ball)
            .shadow(color: .black.opacity(0.6), radius: 2)
            .accessibilityHidden(true)
    }
}
