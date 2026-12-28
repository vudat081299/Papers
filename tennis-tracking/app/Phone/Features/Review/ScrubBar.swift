import SwiftUI

/// Finds one instant in a whole video: the slider for the place, the buttons for the exact frame.
@MainActor
struct ScrubBar: View {
    let clip: ClipPlayer
    let duration: Double

    var body: some View {
        Slider(value: Binding(get: { min(clip.time, duration) }, set: { clip.scrub(to: $0) }), in: 0...max(1, duration)) { Text("Vị trí trong video") }
            .accessibilityValue(Format.clock(clip.time))
        HStack(spacing: 0) {
            step("gobackward.5", "Lùi 5 giây", -5)
            step("chevron.left.2", "Lùi nửa giây", -0.5)
            step("backward.frame", "Lùi một khung hình", -1.0 / 60)
            Spacer(minLength: 0)
            Text(Format.clock(clip.time)).font(.title3.monospacedDigit())
            Spacer(minLength: 0)
            step("forward.frame", "Tiến một khung hình", 1.0 / 60)
            step("chevron.right.2", "Tiến nửa giây", 0.5)
            step("goforward.5", "Tiến 5 giây", 5)
        }
    }

    private func step(_ symbol: String, _ title: String, _ seconds: Double) -> some View {
        Button(title, systemImage: symbol) { clip.scrub(to: min(duration, max(0, clip.time + seconds))) }
            .labelStyle(.iconOnly)
            .font(.title3)
            .frame(width: Theme.minTouch, height: Theme.minTouch)
    }
}
