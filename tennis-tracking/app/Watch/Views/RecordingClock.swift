import SwiftUI

/// Seconds while the screen is on, whole minutes when Always On allows one update a minute.
struct RecordingClock: View {
    /// Said before the time, on the same line.
    var label = ""
    let startedAt: Date
    @Environment(\.isLuminanceReduced) private var isDimmed

    var body: some View {
        TimelineView(.periodic(from: startedAt, by: isDimmed ? 60 : 1)) { context in
            Text(label + time(max(0, context.date.timeIntervalSince(startedAt))))
        }
        .monospacedDigit()
        .lineLimit(1)
    }

    private func time(_ seconds: Double) -> String {
        guard isDimmed else { return Format.clock(seconds) }
        return seconds < 60 ? "0 phút" : Format.spokenDuration((seconds / 60).rounded(.down) * 60)
    }
}
