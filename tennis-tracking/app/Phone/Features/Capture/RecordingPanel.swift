import SwiftUI
import TennisCore

@MainActor
struct RecordingPanel: View {
    let model: CaptureModel
    let onCalibrate: () -> Void
    let onDim: () -> Void

    var body: some View {
        VStack(spacing: 12) {
            if let started = model.recording?.startedAt {
                TimelineView(.periodic(from: started, by: 1)) { context in
                    let elapsed = context.date.timeIntervalSince(started)
                    HStack {
                        Image(systemName: "record.circle").foregroundStyle(.red).accessibilityHidden(true)
                        Text(Format.clock(elapsed)).font(.largeTitle.monospacedDigit().weight(.semibold))
                    }
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("Đã quay \(Format.spokenDuration(elapsed))")
                    if let since = model.watch.recordsSince, context.date.timeIntervalSince(since) < 60 { Card("Vỗ tay ba cái") { ClapRhythm() } }
                }
            }
            if case .warn(let text) = model.monitor.verdict { Notice(level: .warning, text: text) }
            if model.isOnWrongWrist {
                Notice(level: .warning, text: HandText.otherWrist)
            }
            if model.blocks.current != nil { TrialBlockCard(model: model) }

            Card {
                if model.watch.verdict.hasRecording {
                    WatchStatusLabel(link: model.app.link)
                    if case .separate = model.watch.verdict {
                        Text("Watch ghi thành phiên riêng. App sẽ ghép hai bản ghi sau.").font(.footnote).foregroundStyle(.secondary)
                    }
                } else {
                    Label("Watch: xem cảnh báo trên hình", systemImage: "applewatch.slash").font(.subheadline)
                }
                Divider()
                if let free = model.monitor.conditions.freeBytes {
                    row("Còn quay được", "khoảng " + Format.spokenDuration(CaptureSafety.minutesLeft(freeBytes: free) * 60), "internaldrive")
                }
                if let battery = model.monitor.conditions.battery {
                    row("Pin iPhone", Format.percent(battery), model.monitor.conditions.isCharging ? "battery.100percent.bolt" : "battery.50percent")
                }
                row("Khung hình bị rớt", Format.number(Double(model.recording?.dropped ?? 0)), "film")
            }

            Card {
                Button("Đánh dấu lại vạch sân", systemImage: "viewfinder", action: onCalibrate).frame(minHeight: Theme.minTouch)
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
