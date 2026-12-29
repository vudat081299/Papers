import SwiftUI

/// When the strokes of the newest session were hit, on the dark ground its ring is drawn for.
@MainActor
struct MinuteRingPart: View {
    let minutes: SessionMinutes
    var isFirst = false

    var body: some View {
        PagePart("Buổi này theo phút", isFirst: isFirst) {
            SessionRingHero(minutes: minutes)
                .foregroundStyle(Palette.onNight)
                .padding(.vertical, Space.l)
                .frame(maxWidth: .infinity)
                .background(Palette.night, in: RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
        }
    }
}
