import SwiftUI

/// Seconds while the screen is on, whole minutes when Always On allows one update a minute.
struct RecordingClock: View {
    let startedAt: Date
    @Environment(\.isLuminanceReduced) private var isDimmed

    var body: some View {
        Group {
            if isDimmed {
                TimelineView(.periodic(from: startedAt, by: 60)) { context in
                    Text(Self.minutes(from: startedAt, to: context.date)).foregroundStyle(Palette.faint)
                }
            } else {
                Text(startedAt, style: .timer).foregroundStyle(Palette.ink)
            }
        }
        .monospacedDigit()
        .lineLimit(1)
        .multilineTextAlignment(.center)
    }

    static func minutes(from start: Date, to now: Date) -> String {
        let whole = Int(max(0, now.timeIntervalSince(start)) / 60)
        return whole == 0 ? "0 phút" : Format.spokenDuration(Double(whole * 60))
    }
}
