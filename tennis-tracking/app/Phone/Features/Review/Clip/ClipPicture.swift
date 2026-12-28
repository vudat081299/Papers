import SwiftUI

/// The video. A tap stops and starts it, a drag to the side goes through it, two fingers or a double tap come closer.
@MainActor
struct ClipPicture: View {
    private struct Pinch: Equatable {
        var factor: CGFloat = 1
        var point = CGPoint.zero
    }

    /// Seconds of video for a drag over the whole width.
    private static let secondsAcross = 4.0

    let clip: ClipPlayer
    let focus: PictureFocus?
    @Binding var framing: PictureFraming
    @GestureState private var pinch = Pinch()
    @GestureState private var pan = CGSize.zero
    /// Where in the video the drag began.
    @State private var dragStart: Double?

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size
            let zoom = framing.zoom(on: focus, in: size)
            let shown = zoom.moved(by: pan, in: size).pinched(by: pinch.factor, at: pinch.point, in: size)
            ZStack {
                Color.black
                PlayerSurface(player: clip.player)
                    .scaleEffect(shown.scale)
                    .offset(shown.offset)
                    .allowsHitTesting(false)
                if clip.failed { failure }
            }
            .contentShape(Rectangle())
            .gesture(dragging(zoom, in: size))
            .simultaneousGesture(pinching(zoom, in: size))
            .onTapGesture(count: 2) { point in
                withAnimation(.snappy) {
                    framing = zoom.isOn ? .whole : PictureFraming(zoom.pinched(by: PictureZoom.doubleTap, at: Self.fromCentre(point, size), in: size))
                }
            }
            .onTapGesture { clip.toggle() }
            // The phone was turned: the old place means nothing in the new frame.
            .onChange(of: size) { if case .free = framing { framing = .whole } }
        }
        .clipped()
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Video")
    }

    private var failure: some View {
        VStack(spacing: Space.s) {
            Image(systemName: "video.slash").font(.title2)
            Text("Không mở được video").font(.headline)
            Text("File video của buổi này có thể đã hỏng.").font(.footnote)
        }
        .multilineTextAlignment(.center)
        .foregroundStyle(Palette.onNight)
        .padding(Space.l)
    }

    private func pinching(_ zoom: PictureZoom, in size: CGSize) -> some Gesture {
        MagnifyGesture()
            .updating($pinch) { value, state, _ in state = Pinch(factor: value.magnification, point: Self.fromCentre(value.startLocation, size)) }
            .onEnded { value in framing = PictureFraming(zoom.pinched(by: value.magnification, at: Self.fromCentre(value.startLocation, size), in: size)) }
    }

    /// Moves a picture that is close; goes through the video when all of it is in sight.
    private func dragging(_ zoom: PictureZoom, in size: CGSize) -> some Gesture {
        DragGesture()
            .updating($pan) { value, state, _ in if zoom.isOn { state = value.translation } }
            .onChanged { value in if !zoom.isOn { scrub(by: value.translation, across: size.width) } }
            .onEnded { value in
                dragStart = nil
                if zoom.isOn { framing = PictureFraming(zoom.moved(by: value.translation, in: size)) }
            }
    }

    private func scrub(by step: CGSize, across width: CGFloat) {
        guard dragStart != nil || abs(step.width) > abs(step.height) else { return }
        let start = dragStart ?? clip.time
        dragStart = start
        clip.scrub(to: start + Double(step.width / max(1, width)) * Self.secondsAcross)
    }

    private static func fromCentre(_ point: CGPoint, _ size: CGSize) -> CGPoint {
        CGPoint(x: point.x - size.width / 2, y: point.y - size.height / 2)
    }
}
