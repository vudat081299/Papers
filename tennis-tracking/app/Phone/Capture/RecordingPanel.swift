import SwiftUI
import TennisCore

@MainActor
struct RecordingPanel: View {
    let model: CaptureModel
    let onCalibrate: () -> Void
    let onDim: () -> Void

    var body: some View {
        VStack(spacing: 12) {
            if let started = model.startedAt {
                TimelineView(.periodic(from: started, by: 1)) { context in
                    let elapsed = context.date.timeIntervalSince(started)
                    HStack {
                        Image(systemName: "record.circle").foregroundStyle(.red).accessibilityHidden(true)
                        Text(Format.clock(elapsed)).font(.largeTitle.monospacedDigit().weight(.semibold))
                    }
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("Đã quay \(Format.spokenDuration(elapsed))")
                    if elapsed < 60 { Card("Vỗ tay ba cái") { ClapRhythm() } }
                }
            }
            if case .warn(let text) = model.monitor.verdict { Notice(level: .warning, text: text) }
            if model.trialling != nil { TrialBlockCard(model: model) }

            Card {
                WatchStatusLabel(link: model.app.link, sessionID: model.info?.sessionID)
                if let reply = model.watchReply { Text(reply).font(.footnote).foregroundStyle(.secondary) }
                Divider()
                if let free = model.monitor.conditions.freeBytes {
                    row("Còn quay được", "khoảng " + Format.spokenDuration(CaptureSafety.minutesLeft(freeBytes: free) * 60), "internaldrive")
                }
                if let battery = model.monitor.conditions.battery {
                    row("Pin iPhone", Format.percent(battery), model.monitor.conditions.isCharging ? "battery.100percent.bolt" : "battery.50percent")
                }
                row("Khung hình bị rớt", Format.number(Double(model.dropped)), "film")
            }

            Card {
                Button("Hiệu chuẩn lại", systemImage: "viewfinder", action: onCalibrate).frame(minHeight: Theme.minTouch)
                Text("Dùng khi máy bị xê dịch hoặc vạch xanh lệch khỏi vạch thật.").font(.footnote).foregroundStyle(.secondary)
                Button("Tắt màn hình cho đỡ nóng", systemImage: "moon", action: onDim).frame(minHeight: Theme.minTouch)
            }
            .disabled(model.phase != .recording)
        }
        .padding(12)
    }

    private func row(_ title: String, _ value: String, _ symbol: String) -> some View {
        LabeledContent {
            Text(value).monospacedDigit()
        } label: {
            Label(title, systemImage: symbol)
        }
        .font(.subheadline)
        .accessibilityElement(children: .combine)
    }
}

/// The block being played in a trial. Says which way to play, never how the trial is going.
@MainActor
struct TrialBlockCard: View {
    let model: CaptureModel

    var body: some View {
        if let current = model.trialling {
            Card("Lượt \(current.index + 1) trên \(current.trial.order.count)") {
                Text(current.trial.armTitle(current.index)).font(.title2.bold())
                Text(current.trial.way(current.index)).font(.body)
                Text("Đánh \(current.trial.strokesPerBlock) cú.").font(.subheadline).foregroundStyle(.secondary)
                if current.startedAt == nil {
                    Button("Bắt đầu lượt") { model.beginBlock() }.buttonStyle(.primary)
                } else {
                    Button("Xong lượt") { Task { await model.finishBlock() } }.buttonStyle(.primary(.orange))
                }
            }
            .disabled(!model.isRecording)
        }
    }
}
