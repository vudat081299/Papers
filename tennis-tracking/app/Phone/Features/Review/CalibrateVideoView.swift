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

    /// The film does not say it before the lines are marked, but most sessions are filmed as the last one was.
    private var place: CameraPlace { model.bundle?.calibrations.last?.cameraPlace ?? model.app.settings.cameraPlace }

    var body: some View {
        NavigationStack {
            PictureStage { chooser } page: { ScrollView { next.padding(Space.page) } }
                .nightNavigation("Đánh dấu vạch sân", band: Palette.scrim)
                .toolbar { ToolbarItem(placement: .topBarLeading) { Button { dismiss() } label: { BarIcon("xmark") }.accessibilityLabel("Đóng") } }
        }
        .task(id: second) { await load() }
        .fullScreenCover(isPresented: $isTapping) {
            if let still {
                CalibrationView(image: still.image, validFrom: isFirst ? model.videoStart : still.time, place: place) { record in
                    Task {
                        await model.calibrate(record)
                        dismiss()
                    }
                }
            }
        }
    }

    /// The moment of the video to mark the lines on.
    private var chooser: some View {
        VStack(spacing: Space.xs) {
            picture
            Text(Format.clock(second)).font(.title2.bold().monospacedDigit()).accessibilityHidden(true).padding(.top, Space.s)
            Slider(value: $second, in: 0...duration) { Text("Thời điểm trong video") }
                .tint(Palette.onNight)
                .padding(.horizontal, Space.page)
                .accessibilityValue(Format.clock(second))
        }
        .padding(.bottom, Radius.page + Space.s)
    }

    private var next: some View {
        VStack(alignment: .leading, spacing: Space.l) {
            Text(isFirst ? "Chọn lúc không ai che vạch sân" : "Máy bị xê dịch? Chọn ngay sau lúc đó").font(.title2.bold())
            Button("Đánh dấu trên hình này") { isTapping = true }.buttonStyle(.primary).disabled(still == nil)
            if !isFirst {
                MoreText(["Vạch vàng là lần đánh dấu đang dùng.", "Lần đánh dấu mới áp dụng từ thời điểm bạn chọn trở đi. Phần trước đó giữ như cũ."],
                         title: "Đánh dấu lại thì sao?")
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var picture: some View {
        ZStack {
            Color.black
            if let still {
                Image(decorative: still.image, scale: 1).resizable()
                CourtLines(lines: oldLines(still.time))
            } else if failed {
                Label("Không đọc được hình ở lúc này. Kéo tới lúc khác.", systemImage: "photo.badge.exclamationmark")
                    .font(.subheadline).foregroundStyle(.white).padding(Space.l)
            } else {
                ProgressView().tint(.white)
            }
        }
        .aspectRatio(16 / 9, contentMode: .fit)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(failed ? "Không đọc được hình ở lúc này" : "Khung hình ở \(Format.clock(second))")
    }

    private func load() async {
        try? await Task.sleep(for: .milliseconds(200))
        guard !Task.isCancelled else { return }
        let (url, time, frames) = (url, model.videoStart + second, model.bundle?.frames ?? [])
        let loaded = try? await Task.detached { try await VideoStill.load(url, at: time, frames: frames) }.value
        guard !Task.isCancelled else { return }
        still = loaded
        failed = loaded == nil
    }

    private func oldLines(_ time: Double) -> [(Point2, Point2)] {
        guard !isFirst, let record = model.bundle?.calibration(at: time) else { return [] }
        return CourtLines.projected(record)
    }
}
