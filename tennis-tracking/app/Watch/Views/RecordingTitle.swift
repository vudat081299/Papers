import SwiftUI

/// A few words beside the system's clock: an alarm, or that it records. A small triangle says that the second page has more.
struct RecordingTitle: View {
    let caution: Caution?
    /// Given when the time has no room of its own.
    let startedAt: Date?
    @Environment(\.isLuminanceReduced) private var isDimmed

    var body: some View {
        HStack(spacing: Space.xs) {
            Image(systemName: caution?.severity.symbol ?? "circle.fill")
                .imageScale(.small)
                .accessibilityHidden(caution == nil)
            if let caution, caution.isAlarm {
                Text(caution.title)
            } else if let startedAt {
                RecordingClock(startedAt: startedAt)
            } else {
                Text("Đang ghi")
            }
        }
        .font(.footnote.weight(.semibold))
        .lineLimit(1)
        .minimumScaleFactor(0.7)
        .foregroundStyle(ink)
        // The clock beside it does not grow either.
        .dynamicTypeSize(...DynamicTypeSize.xLarge)
    }

    private var ink: Color {
        guard let caution else { return Palette.good }
        if caution.isAlarm, caution.severity == .error, !isDimmed { return .white }
        return caution.severity.ink
    }
}
