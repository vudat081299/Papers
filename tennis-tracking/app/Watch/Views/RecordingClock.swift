import SwiftUI

/// Seconds while the screen is on, whole minutes when Always On allows one update a minute.
struct RecordingClock: View {
    let startedAt: Date
    @Environment(\.isLuminanceReduced) private var isDimmed

    var body: some View {
        Group {
            if isDimmed {
                TimelineView(.periodic(from: startedAt, by: 60)) { context in
                    Text(minutes(from: startedAt, to: context.date))
                }
            } else {
                Text(startedAt, style: .timer)
            }
        }
        .monospacedDigit()
        .lineLimit(1)
    }

    private func minutes(from start: Date, to now: Date) -> String {
        let whole = Int(max(0, now.timeIntervalSince(start)) / 60)
        return whole == 0 ? "0 phút" : Format.spokenDuration(Double(whole * 60))
    }
}
