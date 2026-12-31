import SwiftUI
import TennisCore

/// One swipe away from Mark, because a bent wrist can press the screen: Stop, and how the recording is doing.
struct StopPage: View {
    let recording: Recording
    @Environment(WatchModel.self) private var model
    @State var isConfirmingStop = false
    @State private var showsStatus = false

    var body: some View {
        Dial(mood: .stop, ring: .session(recording.summary.series, isLive: false)) {
            // While the camera is paused nobody hears them.
            if isEnding {
                Text("Đang dừng cả hai…").font(.footnote.weight(.semibold)).foregroundStyle(Palette.ink)
            } else if model.hasPhoneCamera, !isPaused {
                Text("Vỗ tay ba cái").font(.footnote.weight(.semibold)).foregroundStyle(Palette.ink)
            }
            Button("Stop") { isConfirmingStop = true }
                .buttonStyle(RoundButtonStyle(role: .stop, diameter: 82))
                .layoutPriority(-1)
                .disabled(isEnding)
            Button { showsStatus = true } label: { status }
                .buttonStyle(.plain)
                .accessibilityHint("Xem tình trạng ghi")
        }
        .besideClock {
            PhoneSign(isThere: isFilming)
                .accessibilityLabel(isFilming ? "iPhone đang quay" : isPaused ? "iPhone tạm dừng" : "iPhone không quay")
        }
        .sheet(isPresented: $showsStatus) {
            StatusView(cautions: model.recordingCautions, startedAt: recording.startedAt, battery: model.device.battery,
                       camera: recording.cameraWarning == nil ? camera : nil)
        }
        .confirmationDialog("Dừng ghi?", isPresented: $isConfirmingStop) {
            if model.canStopPhone { Button("Dừng cả hai", role: .destructive) { Task { await model.stopBoth() } } }
            Button(model.canStopPhone ? "Chỉ dừng Watch" : "Stop", role: .destructive) { Task { await model.stop() } }
            Button("Không dừng", role: .cancel) {}
        } message: {
            if model.canStopPhone { Text(isPaused ? "Chỉ dừng Watch thì buổi trên iPhone vẫn mở." : "Chỉ dừng Watch thì iPhone vẫn quay tiếp.") }
        }
    }

    private var isPaused: Bool { model.phoneNote?.isPause == true }
    private var isEnding: Bool { model.ask.waiting == .stop }
    private var isFilming: Bool { model.hasPhoneCamera && recording.cameraWarning == nil && !isPaused }

    private var camera: String {
        guard model.hasPhoneCamera else { return "Chỉ Watch ghi, không có video" }
        return model.phoneNote?.text ?? "iPhone đang quay"
    }

    /// The worst thing there is to know, or the battery.
    private var status: some View {
        let caution = model.recordingCautions.first
        return Text(caution?.title ?? model.device.battery.map { "Pin \(Format.percent($0))" } ?? "Tình trạng")
            .font(.footnote.weight(.medium))
            .foregroundStyle(caution?.severity.ink ?? Palette.faint)
            .padding(.vertical, 2)
            .contentShape(Rectangle().inset(by: -Space.m))
    }
}
