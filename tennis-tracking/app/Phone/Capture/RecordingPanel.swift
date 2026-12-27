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
                    if let since = model.watchSince, context.date.timeIntervalSince(since) < 60 { Card("Vỗ tay ba cái") { ClapRhythm() } }
                }
            }
            if case .warn(let text) = model.monitor.verdict { Notice(level: .warning, text: text) }
            if model.isOnWrongWrist {
                Notice(level: .warning, text: "Watch không ở tay cầm vợt. Đeo tay này app vẫn tìm ra phần lớn cú, nhưng không có tốc độ vung và không phân biệt được vô-lê.")
            }
            if model.trialling != nil { TrialBlockCard(model: model) }

            Card {
                if model.watch.hasRecording {
                    WatchStatusLabel(link: model.app.link)
                    if case .separate = model.watch {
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
                row("Khung hình bị rớt", Format.number(Double(model.dropped)), "film")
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

/// What the player must not miss. Lies over the picture, so no scrolling can hide it.
@MainActor
struct RecordingAlerts: View {
    let model: CaptureModel

    var body: some View {
        VStack(spacing: 8) {
            if let pause = model.pause {
                box(.red, "video.slash.fill", "CAMERA ĐANG DỪNG", "Lý do: \(pause.reason). \(pause.advice)")
            }
            switch model.watch {
            case .notRecording(let text):
                box(.red, "applewatch.slash", model.watchHasRecorded ? "WATCH ĐÃ NGỪNG GHI" : "WATCH CHƯA GHI",
                    text + " Không có Watch thì buổi này không có số liệu cú đánh.", retries: true)
            case .lost:
                box(.orange, "applewatch.slash", "MẤT LIÊN LẠC VỚI WATCH",
                    "Không biết Watch còn ghi không. Xem màn hình Watch, hoặc lại gần iPhone để kiểm tra.")
            case .recording, .separate: EmptyView()
            }
        }
    }

    private func box(_ color: Color, _ symbol: String, _ title: String, _ text: String, retries: Bool = false) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Label(title, systemImage: symbol).font(.title3.bold())
            Text(text).font(.subheadline)
            if retries {
                Button(model.isCallingWatch ? "Đang gọi Watch…" : "Thử lại") { Task { await model.retryWatch() } }
                    .buttonStyle(.borderedProminent)
                    .tint(.white)
                    .foregroundStyle(.red)
                    .disabled(model.isCallingWatch)
            }
        }
        .foregroundStyle(.white)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(12)
        .background(color, in: RoundedRectangle(cornerRadius: 12))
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
            Text("Bấm được cả trên Watch.").font(.footnote).foregroundStyle(.secondary)
        }
    }
}
