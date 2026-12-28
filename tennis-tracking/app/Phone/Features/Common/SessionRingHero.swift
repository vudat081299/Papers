import SwiftUI
import TennisCore

/// A session as a ring, its strokes counted in the middle.
@MainActor
struct SessionRingHero: View {
    let minutes: SessionMinutes

    var body: some View {
        VStack(spacing: Space.l) {
            RingFrame { SessionRing(series: minutes.series) } middle: { RingNumber("\(minutes.strokes)", minutes.caption) }
            LegendRow(legend).fixedSize(horizontal: false, vertical: true).padding(.horizontal, Space.page)
        }
    }

    private var legend: [LegendRow.Entry] {
        var entries = [LegendRow.Entry(Palette.nightJade, "mỗi vạch \(minutes.series.minutesPerTick) phút")]
        if minutes.missed > 0 { entries.append(.init(Palette.nightCoral, "\(minutes.missed) hỏng")) }
        if minutes.marks > 0 { entries.append(.init(Palette.ball, "\(minutes.marks) đánh dấu")) }
        return entries
    }
}

/// The size of the ring on the top of a page, and the room inside it.
@MainActor
struct RingFrame<Ring: View, Middle: View>: View {
    var width: CGFloat = 307
    @ViewBuilder let ring: Ring
    @ViewBuilder let middle: Middle

    var body: some View {
        ZStack {
            ring
            middle.frame(width: width * 0.55)
        }
        .frame(width: width, height: width)
    }
}
