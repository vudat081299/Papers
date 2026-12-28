import SwiftUI

/// The few words beside the clock of the Watch: an alarm, or that it records. A small triangle says that the second page has more.
struct RecordingTitle: View {
    let caution: Caution?
    /// Given when the time has no room of its own.
    let clock: Date?
    @Environment(\.isLuminanceReduced) private var isDimmed

    var body: some View {
        words
            .font(.footnote.weight(.semibold))
            .foregroundStyle(ink)
    }

    @ViewBuilder
    private var words: some View {
        let sign = Image(systemName: caution?.severity.symbol ?? "circle.fill")
        if let caution, caution.isAlarm {
            Text("\(sign) \(caution.title)")
        } else if let clock, isDimmed {
            TimelineView(.periodic(from: clock, by: 60)) { context in
                Text("\(sign) \(RecordingClock.minutes(from: clock, to: context.date))")
            }
        } else if let clock {
            Text("\(sign) \(Text(clock, style: .timer))")
        } else {
            Text("\(sign) Đang ghi")
        }
    }

    private var ink: Color {
        guard let caution else { return Palette.good }
        if caution.isAlarm, caution.severity == .error, !isDimmed { return .white }
        return caution.severity.ink
    }
}
