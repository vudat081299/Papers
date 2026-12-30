import SwiftUI
import TennisCore

/// One swipe away from Mark, because a bent wrist can press the screen: Stop, and how the recording is doing.
struct StopPage: View {
    let recording: Recording
    @Environment(WatchModel.self) private var model
    @State private var isConfirmingStop = false
    @State private var showsStatus = false

    var body: some View {
        Dial(mood: .stop, ring: .session(recording.summary.series, isLive: false)) {
            // While the camera is paused nobody hears them.
            if model.hasPhoneCamera, !isPaused {
                Text("Vỗ tay ba cái").font(.footnote.weight(.semibold)).foregroundStyle(Palette.ink)
            }
            Button("Stop") { isConfirmingStop = true }
                .buttonStyle(RoundButtonStyle(role: .stop, diameter: 82))
                .layoutPriority(-1)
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
            Button("Stop", role: .destructive) { Task { await model.stop() } }
            Button("Không dừng", role: .cancel) {}
        } message: {
            if model.hasPhoneCamera { Text((isPaused ? "" : "iPhone vẫn quay tiếp. ") + "Bấm Stop trên iPhone thì dừng cả hai.") }
        }
    }

    private var isPaused: Bool { model.phoneNote == .paused || model.phoneNote == .playsOn }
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
