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
            if model.hasPhoneCamera {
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
                .font(.footnote)
                .dynamicTypeSize(...DynamicTypeSize.xLarge)
                .accessibilityLabel(isFilming ? "iPhone đang quay" : "iPhone không quay")
        }
        .sheet(isPresented: $showsStatus) {
            StatusView(cautions: model.recordingCautions, startedAt: recording.startedAt, battery: model.device.battery,
                       camera: recording.cameraWarning == nil ? (model.hasPhoneCamera ? "iPhone đang quay" : "Chỉ Watch ghi, không có video") : nil)
        }
        .confirmationDialog("Dừng ghi?", isPresented: $isConfirmingStop) {
            Button("Stop", role: .destructive) { Task { await model.stop() } }
            Button("Ghi tiếp", role: .cancel) {}
        } message: {
            if model.hasPhoneCamera { Text("iPhone vẫn quay tiếp. Bấm Stop trên iPhone thì dừng cả hai.") }
        }
    }

    private var isFilming: Bool { model.hasPhoneCamera && recording.cameraWarning == nil }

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
