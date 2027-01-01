import SwiftUI

/// The numbers of the Watch at the moment on screen, in one line on the dark ground beside the picture.
@MainActor
struct MomentStrip: View {
    let clip: ClipPlayer
    let reader: MomentReader
    let curve: ClipCurve?

    var body: some View {
        let moment = reader.at(clip.time, on: curve)
        HStack(spacing: Space.m) {
            if reader.hasHeart { number("Tim", moment.bpm.map { "\($0)" }, widest: "000") }
            if reader.hasSwing { number("Cổ tay", moment.dps.map(Format.swing), widest: Format.swing(8888)) }
            Spacer(minLength: 0)
            number("Phút", Format.clock(moment.second), widest: moment.second >= 3600 ? "0:00:00" : "00:00")
        }
        .font(.footnote)
        .lineLimit(1)
        .minimumScaleFactor(0.7)
        // One line for every text size, as the curve.
        .dynamicTypeSize(...DynamicTypeSize.xxLarge)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Số đo lúc này")
        .accessibilityValue(reader.spoken(moment))
        .accessibilityAddTraits(.updatesFrequently)
    }

    /// The widest number keeps the place, so that nothing moves while the numbers change.
    private func number(_ name: String, _ value: String?, widest: String) -> some View {
        HStack(spacing: Space.xs) {
            Text(name).foregroundStyle(Palette.onNightFaint)
            Text(widest).hidden()
                .overlay(alignment: .trailing) { Text(value ?? "–") }
                .fontWeight(.semibold)
                .monospacedDigit()
        }
    }
}

extension ReviewModel {
    /// The numbers beside the picture; `nil` while the clocks of the two devices are not matched.
    func moment(on clip: ClipPlayer, curve: ClipCurve?) -> MomentStrip? {
        bundle.flatMap(MomentReader.init).map { MomentStrip(clip: clip, reader: $0, curve: curve) }
    }
}
