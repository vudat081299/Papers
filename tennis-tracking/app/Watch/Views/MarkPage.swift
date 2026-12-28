import SwiftUI
import TennisCore

/// What a glance during play needs: is it recording, for how long, and Mark. Trouble changes the words at the top and the background, so Mark stays in its place.
struct MarkPage: View {
    let recording: WatchModel.Recording
    @Environment(WatchModel.self) private var model
    @Environment(\.isLuminanceReduced) private var isDimmed

    var body: some View {
        VStack(spacing: Space.xs) {
            if let block = model.block {
                BlockPanel(block: block)
            } else {
                RecordingClock(startedAt: startedAt)
                    .foregroundStyle(isDimmed ? Palette.faint : Palette.ink)
                    .font(.system(size: 44, weight: .semibold, design: .rounded))
                    .minimumScaleFactor(0.5)
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: .infinity)
                    .frame(height: 50)
            }
            MarkButton(count: recording.markCount, role: model.block == nil ? .main : .quiet) { model.mark() }
        }
        .fillsScreen()
        .besideClock {
            RecordingTitle(caution: model.recordingCautions.first, startedAt: model.block == nil ? nil : startedAt)
        }
        .background(background)
    }

    private var startedAt: Date { recording.startedAt ?? Date() }

    private var background: Color {
        guard !isDimmed, let caution = model.recordingCautions.first, caution.isAlarm else { return .black }
        return caution.severity == .error ? Palette.stop : Palette.warningFill
    }
}

private struct MarkButton: View {
    let count: Int
    let role: BigButtonStyle.Role
    let mark: () -> Void

    var body: some View {
        Button(action: mark) {
            HStack(alignment: .firstTextBaseline, spacing: Space.s) {
                Text("Mark")
                if count > 0 {
                    Text(verbatim: "\(count)")
                        .font(.title2.bold())
                        .monospacedDigit()
                        .opacity(0.7)
                        .contentTransition(.numericText())
                }
            }
            .animation(.snappy, value: count)
        }
        .buttonStyle(BigButtonStyle(role: role))
        .accessibilityLabel("Mark")
        .accessibilityValue("Đã đánh dấu \(count) lần")
        .accessibilityHint("Đánh dấu cú vừa đánh")
    }
}
