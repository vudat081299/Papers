import SwiftUI

/// How the recording is doing, and Stop.
struct StatusPage: View {
    @Environment(WatchModel.self) private var model
    @State private var isConfirmingStop = false

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Space.s) {
                if model.recordingCautions.isEmpty {
                    Label("Đang ghi tốt", systemImage: Severity.good.symbol)
                        .font(.headline)
                        .foregroundStyle(Palette.good)
                } else {
                    ForEach(model.recordingCautions) { CautionView(caution: $0) }
                }
                surroundings
                Button("Stop") { isConfirmingStop = true }
                    .buttonStyle(BigButtonStyle(role: .stop))
                    .frame(height: Touch.field)
            }
            .padding(.horizontal, ScreenLayout.side)
            .padding(.bottom, ScreenLayout.bottom)
        }
        .ignoresSafeArea(.container, edges: .horizontal)
        .confirmationDialog("Dừng ghi?", isPresented: $isConfirmingStop) {
            Button("Stop", role: .destructive) { Task { await model.stop() } }
            Button("Ghi tiếp", role: .cancel) {}
        } message: {
            if model.hasPhoneCamera { Text("iPhone vẫn quay tiếp. Bấm Stop trên iPhone thì dừng cả hai.") }
        }
    }

    private var surroundings: some View {
        VStack(alignment: .leading, spacing: 2) {
            if let battery = model.device.battery { Text("Pin \(Format.percent(battery))") }
            if model.recording?.cameraWarning == nil {
                Text(model.hasPhoneCamera ? "iPhone đang quay" : "Chỉ Watch ghi, không có video")
            }
        }
        .font(.footnote)
        .foregroundStyle(Palette.faint)
    }
}
