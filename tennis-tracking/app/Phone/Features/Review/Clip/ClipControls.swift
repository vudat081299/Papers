import SwiftUI

/// Everything that moves the video: slow motion, single frames, play, and how close the picture is. Always on a dark ground.
@MainActor
struct ClipControls: View {
    let clip: ClipPlayer
    /// Length of one frame, seconds.
    let frame: Double
    @Binding var framing: PictureFraming
    /// Beside a picture that fills a phone on its side.
    var isUpright = false

    var body: some View {
        let layout = isUpright ? AnyLayout(VStackLayout(spacing: Space.s)) : AnyLayout(HStackLayout(spacing: Space.s))
        layout {
            slow
            if !isUpright { Spacer(minLength: 0) }
            key("Lùi một khung hình", { clip.step(-frame) }) { symbol("backward.frame.fill") }.buttonRepeatBehavior(.enabled)
            play
            key("Tiến một khung hình", { clip.step(frame) }) { symbol("forward.frame.fill") }.buttonRepeatBehavior(.enabled)
            if !isUpright { Spacer(minLength: 0) }
            zoom
        }
        // The circles have one size for every text size.
        .dynamicTypeSize(...DynamicTypeSize.xLarge)
    }

    private var play: some View {
        Button { clip.toggle() } label: {
            Image(systemName: clip.isPlaying ? "pause.fill" : "play.fill").font(.title2)
                .foregroundStyle(Palette.nightInk)
                .frame(width: Touch.button, height: Touch.button)
                .background(Palette.onNight, in: Circle())
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(clip.isPlaying ? "Tạm dừng" : "Phát")
    }

    private var slow: some View {
        key("Xem chậm bốn lần", isOn: clip.isSlow, { clip.isSlow.toggle() }) { Text("¼×").font(.subheadline.weight(.semibold)) }
            .accessibilityAddTraits(clip.isSlow ? .isSelected : [])
    }

    private var zoom: some View {
        let isWhole = framing == .whole
        return key(isWhole ? "Phóng to" : "Xem cả hình", { withAnimation(.snappy) { framing = isWhole ? .close : .whole } }) {
            symbol(isWhole ? "arrow.up.left.and.arrow.down.right" : "arrow.down.right.and.arrow.up.left")
        }
    }

    private func symbol(_ name: String) -> some View { Image(systemName: name).font(.subheadline.weight(.semibold)) }

    private func key<Face: View>(_ title: String, isOn: Bool = false, _ action: @escaping () -> Void, @ViewBuilder face: () -> Face) -> some View {
        let face = face()
        return Button(action: action) {
            face
                .foregroundStyle(isOn ? Palette.nightInk : Palette.onNight)
                .frame(width: Touch.small, height: Touch.small)
                .background(isOn ? Palette.onNight : Palette.scrim.opacity(0.5), in: Circle())
                .background(Palette.nightGlass, in: Circle())
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(title)
    }
}
