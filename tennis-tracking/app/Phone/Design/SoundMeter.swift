import SwiftUI

/// What the microphone hears now, with a line at the least loudness that counts.
@MainActor
struct SoundMeter: View {
    /// dB below full scale.
    static let range = -80.0 ... -10.0

    let level: Double
    let least: Double

    var body: some View {
        GeometryReader { place in
            let width = place.size.width
            ZStack(alignment: .leading) {
                Capsule().fill(Palette.sunken)
                Capsule().fill(level >= least ? Palette.jade : Palette.muted).frame(width: width * Self.share(level))
                Rectangle().fill(Palette.ink).frame(width: 2).offset(x: width * Self.share(least))
            }
        }
        .frame(height: 10)
        .accessibilityElement()
        .accessibilityLabel(level >= least ? "Tiếng đang nghe đủ to" : "Tiếng đang nghe chưa đủ to")
    }

    private static func share(_ loudness: Double) -> Double {
        min(1, max(0, (loudness - range.lowerBound) / (range.upperBound - range.lowerBound)))
    }
}
