import SwiftUI
import TennisCore

struct RecordingView: View {
    @Environment(WatchModel.self) private var model
    @State private var isConfirmingStop = false

    var body: some View {
        if model.phase == .saving {
            ProgressView("Đang lưu…")
        } else {
            VStack(spacing: 6) {
                if let startedAt = model.startedAt {
                    Text(startedAt, style: .timer)
                        .font(.system(.title, design: .rounded).monospacedDigit())
                        .accessibilityLabel("Thời gian đã ghi")
                }
                health
                Spacer(minLength: 0)
                Button {
                    model.mark()
                } label: {
                    Label(model.markCount == 0 ? "Mark" : "Mark · \(model.markCount)", systemImage: "flag.fill")
                        .frame(maxWidth: .infinity)
                }
                .buttonStyle(.borderedProminent)
                .tint(.blue)
                .controlSize(.large)
                Button(role: .destructive) {
                    isConfirmingStop = true
                } label: {
                    Label("Stop", systemImage: "stop.fill").frame(maxWidth: .infinity)
                }
            }
            // The wrist bends during play and can press the screen.
            .confirmationDialog("Dừng ghi?", isPresented: $isConfirmingStop) {
                Button("Stop", role: .destructive) { Task { await model.stop() } }
                Button("Ghi tiếp", role: .cancel) {}
            }
        }
    }

    @ViewBuilder
    private var health: some View {
        let progress = model.progress
        VStack(spacing: 2) {
            if model.isStalled {
                Label("Không nhận được mẫu", systemImage: "exclamationmark.triangle.fill").foregroundStyle(.orange)
            } else {
                Text("\(progress.rateHz.formatted(.number.precision(.fractionLength(0)))) mẫu/giây")
                    .foregroundStyle(progress.sampleCount == 0 || progress.rateHz >= 0.95 * TennisConfig.sampleRate ? Color.primary : Color.orange)
            }
            if progress.gapCount > 0 {
                Text("\(progress.gapCount) khoảng trống, tổng \(progress.gapSeconds.formatted(.number.precision(.fractionLength(1)))) giây")
                    .foregroundStyle(.orange)
            }
            if let battery = model.device.battery, battery <= RecorderLimits.lowBattery {
                Label(battery.formatted(.percent.precision(.fractionLength(0))), systemImage: "battery.25percent")
                    .foregroundStyle(.orange)
                    .accessibilityLabel("Pin yếu")
            }
        }
        .font(.footnote)
    }
}
