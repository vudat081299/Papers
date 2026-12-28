import SwiftUI
import TennisCore

/// What a glance during play needs: it records, for how long, and Mark.
struct PlayingFace: View {
    let startedAt: Date
    let summary: PlaySummary
    let mark: () -> Void

    var body: some View {
        Dial(mood: .play, ring: .session(summary.series, isLive: true)) {
            RecordingClock(startedAt: startedAt)
                .dialTitle(size: 39)
                .foregroundStyle(Palette.ink)
            if let line {
                Text(line).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
            }
            MarkButton(count: summary.marks, mark: mark)
        }
    }

    /// Without a true number of swings, the marks are what can be counted.
    private var line: String? {
        if let swings = summary.swings { return "\(Format.number(Double(swings))) nhịp vung" }
        return summary.marks > 0 ? "\(summary.marks) lần Mark" : nil
    }
}
