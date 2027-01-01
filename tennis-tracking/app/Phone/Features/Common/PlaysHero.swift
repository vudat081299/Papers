import SwiftUI

/// The minutes of play in the ring of the session; each tick shows how many balls were heard in its minute.
@MainActor
struct PlaysHero: View {
    let timeline: PlayTimeline?

    var body: some View {
        VStack(spacing: Space.l) {
            RingFrame { SessionRing(series: timeline?.minutes ?? .empty) } middle: {
                if let timeline, !timeline.plays.isEmpty {
                    let number = timeline.number
                    RingNumber(number.value, number.caption)
                } else {
                    RingNumber("–", timeline == nil ? "video đã xoá trước khi tìm" : "chưa nghe ra tiếng bóng")
                }
            }
            if let timeline, !timeline.plays.isEmpty {
                LegendRow([.init(Palette.nightJade, "mỗi vạch \(timeline.minutes.minutesPerTick) phút, dài là nhiều tiếng bóng")])
                    .fixedSize(horizontal: false, vertical: true).padding(.horizontal, Space.page)
            }
        }
    }
}
