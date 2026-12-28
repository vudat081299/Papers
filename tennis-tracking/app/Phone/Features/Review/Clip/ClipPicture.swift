import SwiftUI

/// The video. A tap stops and starts it, two fingers or a double tap bring the far baseline closer.
@MainActor
struct ClipPicture: View {
    private struct Pinch: Equatable {
        var factor: CGFloat = 1
        var point = CGPoint.zero
    }

    let clip: ClipPlayer
    @State private var zoom = PictureZoom()
    @GestureState private var pinch = Pinch()
    @GestureState private var pan = CGSize.zero

    var body: some View {
        GeometryReader { proxy in
            let size = proxy.size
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
            .gesture(dragging(in: size), including: zoom.isOn ? .all : .subviews)
            .simultaneousGesture(pinching(in: size))
            .onTapGesture(count: 2) { point in
                withAnimation(.snappy) { zoom = zoom.isOn ? PictureZoom() : zoom.pinched(by: PictureZoom.doubleTap, at: Self.fromCentre(point, size), in: size) }
            }
            .onTapGesture { clip.toggle() }
        }
        .clipped()
        .overlay(alignment: .bottomTrailing) { if zoom.isOn { wholePicture } }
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
        .foregroundStyle(.white)
        .padding(Space.l)
    }

    private var wholePicture: some View {
        Button { withAnimation(.snappy) { zoom = PictureZoom() } } label: {
            Image(systemName: "arrow.down.right.and.arrow.up.left")
                .font(.footnote.weight(.bold))
                .foregroundStyle(.white)
                .frame(width: 32, height: 32)
                .background(.black.opacity(0.55), in: Circle())
                .frame(width: Touch.small, height: Touch.small)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Xem cả hình")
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

    private static func fromCentre(_ point: CGPoint, _ size: CGSize) -> CGPoint {
        CGPoint(x: point.x - size.width / 2, y: point.y - size.height / 2)
    }
}
