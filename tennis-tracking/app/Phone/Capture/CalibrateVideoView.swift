import SwiftUI
import TennisCore

/// Calibration on a frame of a finished video: for sessions started without one, or when the camera moved.
@MainActor
struct CalibrateVideoView: View {
    let model: ReviewModel
    let url: URL
    @State private var second = 0.0
    @State private var still: VideoStill?
    @State private var isTapping = false
    @State private var failed = false
    @Environment(\.dismiss) private var dismiss

    private var duration: Double { max(1, model.bundle?.videoDuration ?? 1) }
    private var isFirst: Bool { model.bundle?.calibrations.isEmpty ?? true }

    var body: some View {
        NavigationStack {
            VStack(spacing: 16) {
                Group {
                    if let still {
                        Image(decorative: still.image, scale: 1).resizable()
                            .overlay { CourtLines(lines: oldLines(still.time), color: .green) }
                            .accessibilityLabel("Khung hình ở \(Format.clock(second))")
                    } else if failed {
                        ContentUnavailableView("Không đọc được hình ở lúc này", systemImage: "photo.badge.exclamationmark")
                    } else {
                        ProgressView().frame(maxWidth: .infinity, maxHeight: .infinity)
                    }
                }
                .aspectRatio(16 / 9, contentMode: .fit)
                VStack(spacing: 12) {
                    Slider(value: $second, in: 0...duration) { Text("Thời điểm trong video") }
                        .accessibilityValue(Format.clock(second))
                    Text(Format.clock(second)).monospacedDigit()
                    Text(isFirst ? "Chọn lúc không ai che vạch sân." : "Vạch xanh là lần hiệu chuẩn đang dùng. Nếu máy bị xê dịch, chọn ngay sau lúc đó. Lần hiệu chuẩn mới áp dụng từ thời điểm này trở đi.")
                        .font(.subheadline).foregroundStyle(.secondary)
                    Button("Hiệu chuẩn trên hình này") { isTapping = true }.buttonStyle(.primary).disabled(still == nil)
                }
                .padding(.horizontal, 16)
                Spacer()
            }
            .navigationTitle("Hiệu chuẩn sân")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Đóng") { dismiss() } } }
        }
        .task(id: second) {
            try? await Task.sleep(for: .milliseconds(200))
            guard !Task.isCancelled else { return }
            let (url, time, frames) = (url, model.videoStart + second, model.bundle?.frames ?? [])
            let loaded = try? await Task.detached { try await VideoStill.load(url, at: time, frames: frames) }.value
            guard !Task.isCancelled else { return }
            still = loaded
            failed = loaded == nil
        }
        .fullScreenCover(isPresented: $isTapping) {
            if let still {
                CalibrationView(image: still.image, validFrom: isFirst ? model.videoStart : still.time) { record in
                    Task {
                        await model.calibrate(record)
                        dismiss()
                    }
                }
            }
        }
    }

    private func oldLines(_ time: Double) -> [(Point2, Point2)] {
        guard !isFirst, let record = model.bundle?.calibration(at: time) else { return [] }
        return CourtLines.projected(record)
    }
}
