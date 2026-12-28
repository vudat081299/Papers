import SwiftUI

/// Everything that moves the video, in one strip under it: play, single frames and slow motion, around the timeline.
@MainActor
struct ClipDeck<Track: View>: View {
    let clip: ClipPlayer
    /// Length of one frame, seconds.
    let frame: Double
    /// One row instead of two, for a picture that fills the screen.
    var isFlat = false
    @ViewBuilder let track: Track

    var body: some View {
        keys.dynamicTypeSize(...DynamicTypeSize.xxLarge)
    }

    @ViewBuilder private var keys: some View {
        if isFlat {
            HStack(spacing: 0) {
                play
                back
                track.frame(height: 56).padding(.horizontal, Space.xs)
                forward
                speed
            }
        } else {
            HStack(spacing: Space.xs) {
                VStack(spacing: 0) { play; back }
                track.frame(maxHeight: .infinity)
                VStack(spacing: 0) { speed; forward }
            }
            .padding(.horizontal, Space.xs)
            .fixedSize(horizontal: false, vertical: true)
        }
    }

    private var play: some View {
        key(clip.isPlaying ? "Tạm dừng" : "Phát", { clip.toggle() }) {
            Image(systemName: clip.isPlaying ? "pause.fill" : "play.fill").font(.title2)
        }
    }

    private var back: some View {
        key("Lùi một khung hình", { clip.step(-frame) }) { Image(systemName: "backward.frame").font(.body.weight(.semibold)) }
            .buttonRepeatBehavior(.enabled)
    }

    private var forward: some View {
        key("Tiến một khung hình", { clip.step(frame) }) { Image(systemName: "forward.frame").font(.body.weight(.semibold)) }
            .buttonRepeatBehavior(.enabled)
    }

    private var speed: some View {
        key("Tốc độ phát", { clip.speed = clip.speed.next }) {
            Text(clip.speed.title)
                .font(.footnote.weight(.bold).monospacedDigit())
                .foregroundStyle(clip.speed == .normal ? Palette.accent : Palette.onAccent)
                .lineLimit(1).minimumScaleFactor(0.6)
                .frame(width: 44, height: 28)
                .background(clip.speed == .normal ? Palette.accent.opacity(0.12) : Palette.accent, in: Capsule())
        }
        .accessibilityValue(clip.speed.title)
    }

    private func key<Face: View>(_ title: String, _ action: @escaping () -> Void, @ViewBuilder face: () -> Face) -> some View {
        let face = face()
        return Button(action: action) {
            face.frame(width: 48, height: Touch.small).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .foregroundStyle(Palette.accent)
        .accessibilityLabel(title)
    }
}
