import SwiftUI
import TennisCore

/// What a glance during play needs: it records, for how long, and Mark. While the player pauses the camera, the way on takes the place of Mark;
/// a tap beside it still marks.
struct PlayingFace: View {
    let startedAt: Date
    let summary: PlaySummary
    let note: WatchModel.PhoneNote?
    /// The iPhone was asked to film again.
    let isOpening: Bool
    let mark: () -> Void
    let goOn: () -> Void

    var body: some View {
        Dial(mood: .play, ring: .session(summary.series, isLive: true)) {
            RecordingClock(startedAt: startedAt)
                .dialTitle(size: 39)
                .foregroundStyle(Palette.ink)
            if let note {
                Text(note.text).font(.footnote.weight(.semibold)).foregroundStyle(note == .paused || note == .absent ? Palette.ink : Palette.warning)
            } else if let line {
                Text(line).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
            }
            if note?.isPause == true {
                Button(isOpening ? "Đang mở…" : "Quay tiếp", action: goOn)
                    .buttonStyle(PillButtonStyle())
                    .disabled(isOpening)
                    .accessibilityHint("Mở lại camera trên iPhone")
            } else {
                MarkButton(count: summary.marks, mark: mark)
            }
        }
    }

    /// Without a true number of swings, the marks are what can be counted.
    private var line: String? {
        if let swings = summary.swings { return "\(Format.count(swings)) nhịp vung" }
        return summary.marks > 0 ? "\(summary.marks) lần Mark" : nil
    }
}
