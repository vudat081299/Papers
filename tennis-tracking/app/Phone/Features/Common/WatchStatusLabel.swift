import SwiftUI
import TennisCore

@MainActor
struct WatchStatusLabel: View {
    let link: WatchLink

    var body: some View {
        // Ticks so an old status turns stale on screen by itself.
        TimelineView(.periodic(from: .now, by: 3)) { context in WatchLineLabel(line: link.line(now: context.date)) }
    }
}

@MainActor
struct WatchLineLabel: View {
    let line: WatchLine

    var body: some View {
        // Not a `Label`: in a form its text runs around the symbol once the letters are very large.
        HStack(alignment: .firstTextBaseline, spacing: Space.m) {
            Image(systemName: line.symbol).font(.subheadline).foregroundStyle(line.readiness.ink)
            TwoLines(line.text, line.detail, isSmall: true).monospacedDigit().foregroundStyle(Palette.ink)
        }
        .accessibilityElement(children: .combine)
    }
}

extension WatchLink {
    func line(now: Date) -> WatchLine {
        WatchLine(availability: availability, status: isFresh(now: now) ? status : nil, wasRecording: status?.state == .recording)
    }

    func troubles(now: Date = Date(), isOnWrongWrist: Bool) -> WatchTroubles {
        WatchTroubles(isFresh(now: now) ? status : nil, isOnWrongWrist: isOnWrongWrist)
    }
}
