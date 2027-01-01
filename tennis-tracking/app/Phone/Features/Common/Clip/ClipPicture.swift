import SwiftUI

/// The video. A tap stops and starts it, a drag to the side goes through it, a finger that rests on it doubles the speed, two fingers or a
/// double tap come closer.
@MainActor
struct ClipPicture: View {
    /// Seconds of video for a drag over the whole width: few to find one frame of a stroke, many to get through a session.
    enum Reach: Double { case stroke = 4, session = 60 }

    /// A tap that ends a rest of the finger is none.
    private static let tapAfterHold = 0.3

    let clip: ClipPlayer
    let focus: PictureFocus?
    var reach = Reach.stroke
    @Binding var framing: PictureFraming
    @GestureState private var pinch = PicturePinch()
    @GestureState private var pan = CGSize.zero
    /// Where in the video the drag began.
    @GestureState private var dragStart: Double?
    @GestureState private var isHeld = false
    @State private var heldUntil = Date.distantPast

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
                if clip.isFast { fast }
            }
            .contentShape(Rectangle())
            .gesture(dragging(zoom, in: size))
            .simultaneousGesture(pinching(zoom, in: size))
            .simultaneousGesture(holding)
            .onChange(of: isHeld) {
                if isHeld { return clip.speedUp() }
                clip.endSpeedUp()
                heldUntil = .now
            }
            // Also when the system takes the drag away.
            .onChange(of: dragStart == nil) { _, isOver in if isOver { clip.endSlide() } }
            .sensoryFeedback(.selection, trigger: clip.isFast)
            .onTapGesture(count: 2) { point in
                withAnimation(.snappy) {
                    framing = zoom.isOn ? .whole : PictureFraming(zoom.pinched(by: PicturePinch(PictureZoom.doubleTap, at: point, in: size), in: size))
                }
            }
            .onTapGesture { if !clip.isFast, Date.now.timeIntervalSince(heldUntil) > Self.tapAfterHold { clip.toggle() } }
            // The phone was turned: the old place means nothing in the new frame.
            .onChange(of: size) { if case .free = framing { framing = .whole } }
        }
        .roundedPicture()
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Video")
    }

    private var fast: some View {
        Text("2×").font(.subheadline.weight(.semibold)).nightCircle(isOn: true, overPicture: true)
            .padding(Space.s)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            .allowsHitTesting(false)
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

    /// The state lasts until the finger is lifted, wherever it went.
    private var holding: some Gesture {
        LongPressGesture(minimumDuration: 0.35).sequenced(before: DragGesture(minimumDistance: 0))
            .updating($isHeld) { value, isHeld, _ in if case .second(true, _) = value { isHeld = true } }
    }

    /// Moves a picture that is close; goes through the video when all of it is in sight.
    private func dragging(_ zoom: PictureZoom, in size: CGSize) -> some Gesture {
        DragGesture()
            .updating($pan) { value, state, _ in if zoom.isOn { state = value.translation } }
            .updating($dragStart) { value, start, _ in if abs(value.translation.width) > abs(value.translation.height) { start = start ?? clip.time } }
            // The first of two fingers is no drag.
            .onChanged { value in if !zoom.isOn, !isHeld, pinch == PicturePinch() { scrub(by: value.translation, across: size.width) } }
            .onEnded { value in if zoom.isOn { framing = PictureFraming(zoom.moved(by: value.translation, in: size)) } }
    }

    private func scrub(by step: CGSize, across width: CGFloat) {
        guard dragStart != nil || abs(step.width) > abs(step.height) else { return }
        let time = (dragStart ?? clip.time) + Double(step.width / max(1, width)) * reach.rawValue
        if reach == .stroke { clip.scrub(to: time) } else { clip.slide(to: time) }
    }
}
