import SwiftUI

/// The place in the whole video, for finding one moment of it: a slider for the way there, five seconds at a time for the rest.
@MainActor
struct WholeVideoBar: View {
    let clip: ClipPlayer
    let duration: Double

    var body: some View {
        ViewThatFits(in: .vertical) {
            VStack(spacing: 0) {
                slider
                HStack {
                    jump("gobackward.5", "Lùi 5 giây", -5)
                    Spacer(minLength: 0)
                    clock.font(.title3.weight(.semibold).monospacedDigit())
                    Spacer(minLength: 0)
                    jump("goforward.5", "Tiến 5 giây", 5)
                }
            }
            HStack(spacing: Space.s) {
                slider
                clock.font(.footnote.monospacedDigit())
            }
        }
    }

    private var slider: some View {
        Slider(value: Binding(get: { min(clip.time, duration) }, set: { clip.slide(to: $0) }), in: 0...max(1, duration)) {
            Text("Vị trí trong video")
        } onEditingChanged: { isOn in if !isOn { clip.endSlide() } }
            .tint(Palette.accent)
            .accessibilityValue(Format.clock(clip.time))
    }

    private var clock: some View { Text(Format.clock(clip.time)).foregroundStyle(Palette.ink) }

    private func jump(_ symbol: String, _ title: String, _ seconds: Double) -> some View {
        Button { clip.step(seconds) } label: {
            Image(systemName: symbol).font(.title3).frame(width: Touch.small, height: Touch.small).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .foregroundStyle(Palette.accent)
        .accessibilityLabel(title)
    }
}
