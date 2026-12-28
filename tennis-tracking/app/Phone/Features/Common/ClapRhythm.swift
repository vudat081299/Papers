import SwiftUI

/// Shows the rhythm of the three claps: two close together, a wait of about a second, then the third.
@MainActor
struct ClapRhythm: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    private let beats = [0.0, 0.55, 1.75]
    private let cycle = 3.2

    var body: some View {
        HStack(spacing: 14) {
            if reduceMotion {
                pattern(time: nil)
            } else {
                TimelineView(.animation(minimumInterval: 1.0 / 30)) { context in
                    pattern(time: context.date.timeIntervalSinceReferenceDate.truncatingRemainder(dividingBy: cycle))
                }
            }
            Text("Vỗ hai cái liền, đợi khoảng một giây, rồi vỗ cái thứ ba. Đứng cách iPhone dưới 2\u{00A0}m.")
                .font(.footnote)
                .fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Cách vỗ tay: vỗ hai cái liền, đợi khoảng một giây, rồi vỗ cái thứ ba. Đứng cách iPhone dưới 2 mét.")
    }

    private func pattern(time: Double?) -> some View {
        ZStack(alignment: .leading) {
            Capsule().fill(Palette.sunken).frame(width: 76, height: 3)
            ForEach(beats, id: \.self) { beat in
                let isOn = time.map { $0 >= beat && $0 < beat + 0.2 } ?? false
                Circle()
                    .fill(isOn ? Palette.accent : Palette.jadeSoft)
                    .frame(width: 16, height: 16)
                    .scaleEffect(isOn ? 1.35 : 1)
                    .offset(x: beat / 1.75 * 60)
            }
        }
        .frame(width: 76, height: 28)
    }
}
