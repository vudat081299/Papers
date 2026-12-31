import SwiftUI

/// The video. A tap stops and starts it, a drag to the side goes through it, two fingers or a double tap come closer.
@MainActor
struct ClipPicture: View {
    /// Seconds of video for a drag over the whole width.
    private static let secondsAcross = 4.0

    let clip: ClipPlayer
    let focus: PictureFocus?
    @Binding var framing: PictureFraming
    @GestureState private var pinch = PicturePinch()
    @GestureState private var pan = CGSize.zero
    /// Where in the video the drag began.
    @GestureState private var dragStart: Double?

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size
            let zoom = framing.zoom(on: focus, in: size)
            let shown = zoom.moved(by: pan, in: size).pinched(by: pinch, in: size)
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
                    framing = zoom.isOn ? .whole : PictureFraming(zoom.pinched(by: PicturePinch(PictureZoom.doubleTap, at: point, in: size), in: size))
                }
            }
            .onTapGesture { clip.toggle() }
            // The phone was turned: the old place means nothing in the new frame.
            .onChange(of: size) { if case .free = framing { framing = .whole } }
        }
        .roundedPicture()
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
            .updating($pinch) { value, state, _ in state = PicturePinch(value.magnification, at: value.startLocation, in: size) }
            .onEnded { value in framing = PictureFraming(zoom.pinched(by: PicturePinch(value.magnification, at: value.startLocation, in: size), in: size)) }
    }

    /// Moves a picture that is close; goes through the video when all of it is in sight.
    private func dragging(_ zoom: PictureZoom, in size: CGSize) -> some Gesture {
        DragGesture()
            .updating($pan) { value, state, _ in if zoom.isOn { state = value.translation } }
            .updating($dragStart) { value, start, _ in if abs(value.translation.width) > abs(value.translation.height) { start = start ?? clip.time } }
            // The first of two fingers is no drag.
            .onChanged { value in if !zoom.isOn, pinch == PicturePinch() { scrub(by: value.translation, across: size.width) } }
            .onEnded { value in if zoom.isOn { framing = PictureFraming(zoom.moved(by: value.translation, in: size)) } }
    }

    private func scrub(by step: CGSize, across width: CGFloat) {
        guard dragStart != nil || abs(step.width) > abs(step.height) else { return }
        clip.scrub(to: (dragStart ?? clip.time) + Double(step.width / max(1, width)) * Self.secondsAcross)
    }
}
