import SwiftUI
import TennisCore

struct RecordingView: View {
    @Environment(WatchModel.self) private var model
    @State private var isConfirmingStop = false

    var body: some View {
        if model.phase == .saving {
            ProgressView("Đang lưu…")
        } else {
            ScrollView {
                VStack(spacing: 6) {
                    if let startedAt = model.recording?.startedAt {
                        Text(startedAt, style: .timer)
                            .font(.system(.title, design: .rounded).monospacedDigit())
                            .accessibilityLabel("Thời gian đã ghi")
                    }
                    if let warning = model.recording?.cameraWarning { camera(warning) }
                    if let notice = model.notice {
                        Banner(text: notice, symbol: "info.circle.fill", tint: .blue) { model.dismissNotice() }
                    }
                    if let block = model.block { BlockView(block: block) }
                    health
                    Button {
                        model.mark()
                    } label: {
                        Label(marks == 0 ? "Mark" : "Mark · \(marks)", systemImage: "flag.fill")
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
                    // Below the buttons: it cannot be changed during play and must not push them off the screen.
                    if model.isOnWrongWrist { WristWarning() }
                }
            }
            // The wrist bends during play and can press the screen.
            .confirmationDialog("Dừng ghi?", isPresented: $isConfirmingStop) {
                Button("Stop", role: .destructive) { Task { await model.stop() } }
                Button("Ghi tiếp", role: .cancel) {}
            }
        }
    }

    private var marks: Int { model.recording?.markCount ?? 0 }

    private func camera(_ warning: PhoneState.Warning) -> some View {
        let text: String
        switch warning {
        case .paused(let reason): text = "iPhone tạm ngừng quay: \(reason). Watch vẫn ghi."
        case .stopped(let reason): text = reason + " Watch vẫn ghi."
        case .silent: text = "Mất liên lạc với iPhone. Chưa biết máy còn quay không. Watch vẫn ghi."
        }
        return Label {
            Text(text).font(.footnote.bold())
        } icon: {
            Image(systemName: "video.slash.fill")
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(8)
        .background(warning == .silent ? Color.orange.opacity(0.35) : Color.red.opacity(0.6), in: RoundedRectangle(cornerRadius: 10))
    }

    @ViewBuilder
    private var health: some View {
        let progress = model.recording?.progress ?? RecordingProgress()
        VStack(spacing: 2) {
            if model.recording?.isStalled == true {
                Label("Không nhận được mẫu", systemImage: "exclamationmark.triangle.fill").foregroundStyle(.orange)
            } else {
                Text("\(Format.number(progress.rateHz)) mẫu/giây")
                    .foregroundStyle(progress.sampleCount == 0 || progress.rateHz >= 0.95 * TennisConfig.sampleRate ? Color.primary : Color.orange)
            }
            if progress.gapCount > 0 {
                Text("\(progress.gapCount) khoảng trống, tổng \(Format.number(progress.gapSeconds, digits: 1)) giây")
                    .foregroundStyle(.orange)
            }
            if let battery = model.device.battery, battery <= RecorderLimits.lowBattery {
                Label(Format.percent(battery), systemImage: "battery.25percent")
                    .foregroundStyle(.orange)
                    .accessibilityLabel("Pin yếu")
            }
        }
        .font(.footnote)
    }
}

/// The trial block being played. The iPhone stands too far away to press its buttons between blocks.
private struct BlockView: View {
    @Environment(WatchModel.self) private var model
    let block: BlockCue

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Lượt \(block.number)/\(block.total)").font(.caption2).foregroundStyle(.secondary)
            Text(block.title).font(.headline)
            Text(block.way).font(.footnote)
            Text("Đánh \(block.strokes) cú").font(.footnote.bold())
            if model.press?.end != nil {
                ProgressView("Đang báo iPhone…").font(.footnote)
            } else {
                Button {
                    model.pressBlock()
                } label: {
                    Text(block.isRunning ? "Xong lượt" : "Bắt đầu lượt").frame(maxWidth: .infinity)
                }
                .buttonStyle(.borderedProminent)
                .tint(block.isRunning ? .orange : .green)
                if model.press != nil { Text("Chưa báo được iPhone, đang thử lại.").font(.caption2).foregroundStyle(.orange) }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(8)
        .background(Color.gray.opacity(0.25), in: RoundedRectangle(cornerRadius: 10))
    }
}
