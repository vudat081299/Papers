import SwiftUI
import TennisCore

/// Something is wrong enough to be seen from the corner of the eye. Mark stays, because the player may go on.
struct AlarmFace: View {
    let alarm: Caution
    let startedAt: Date
    let summary: PlaySummary
    let mark: () -> Void

    var body: some View {
        Dial(mood: DialMood(alarm.severity), ring: .session(summary.series, isLive: false)) {
            Image(systemName: alarm.symbol ?? alarm.severity.symbol)
                .dialTitle(size: 26)
                .foregroundStyle(alarm.severity.ink)
                .accessibilityHidden(true)
            Text(alarm.title).font(.title3.bold()).foregroundStyle(Palette.onNight)
            // A clock that runs says that the Watch still records.
            RecordingClock(startedAt: startedAt)
                .font(.footnote.weight(.medium))
                .foregroundStyle(Palette.onNightFaint)
            MarkButton(count: summary.marks, role: .onAlarm, mark: mark)
        }
    }
}
