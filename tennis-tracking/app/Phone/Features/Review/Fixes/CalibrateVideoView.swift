import SwiftUI
import TennisCore

/// Calibration on a frame of a finished video: for sessions started without one, or when the camera moved.
@MainActor
struct CalibrateVideoView: View {
    let model: ReviewModel
    let url: URL
    @State private var second: Double
    @State private var still: VideoStill?
    /// The film does not say which lens it was made with, so both are tried.
    @State private var finders: [CourtLineFinder] = []
    @State private var isTapping = false
    @State private var failed = false
    @Environment(\.dismiss) private var dismiss

    init(model: ReviewModel, url: URL) {
        self.model = model
        self.url = url
        // Where the lines are missing.
        _second = State(initialValue: max(0, (model.bundle?.unmarkedAt ?? model.videoStart) - model.videoStart))
    }

    private var duration: Double { max(1, model.bundle?.videoDuration ?? 1) }
    private var spans: CalibrationSpans { model.bundle?.spans ?? CalibrationSpans([]) }
    private var isFirst: Bool { !spans.hasLines }

    /// The phone was still being moved, so lines on this picture would hold for no other one.
    private var isMoving: Bool { still.map { spans.validFrom(markedAt: $0.time) == nil } ?? false }

    /// Those from before the phone was said to have moved: they may still fit.
    private var oldLines: CalibrationRecord? { still.flatMap { spans.restored(at: $0.time).last } }

    /// Starts from the lines this film has already. Without any, most sessions are filmed as the last one was.
    private func marking(_ still: VideoStill) -> CalibrationModel {
        let lines = model.bundle?.calibration(at: still.time) ?? oldLines ?? model.bundle?.calibrations.last(where: \.hasLines)
        let last = model.app.settings.stand
        let stand = last.turned(to: lines?.cameraPlace ?? last.place)
        return CalibrationModel(width: Double(still.image.width), height: Double(still.image.height), stand: stand, from: lines, finders: finders)
    }

    var body: some View {
        NavigationStack {
            PictureStage { chooser } page: { ScrollView { next.padding(Space.page) } }
                .nightNavigation("Đánh dấu vạch sân", band: Palette.scrim)
                .toolbar { ToolbarItem(placement: .topBarLeading) { Button { dismiss() } label: { BarIcon("xmark") }.accessibilityLabel("Đóng") } }
        }
        .task(id: second) { await load() }
        .fullScreenCover(isPresented: $isTapping) {
            if let still {
                CalibrationView(image: still.image, validFrom: holds(from: still.time), model: marking(still)) { record in
                    Task {
                        await model.calibrate(record)
                        dismiss()
                    }
                }
            }
        }
    }

    /// The first lines hold from the start of the film, unless the phone was moved before this picture.
    private func holds(from time: Double) -> Double { isFirst && spans.validFrom(markedAt: time) == time ? model.videoStart : time }

    /// The moment of the video to mark the lines on.
    private var chooser: some View {
        VStack(spacing: Space.xs) {
            picture.padding(.horizontal, Space.l)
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
            Text(title).font(.title2.bold())
            Button("Đánh dấu trên hình này") { isTapping = true }.buttonStyle(.primary).disabled(still == nil || isMoving)
            if isMoving {
                Notice(.info, text: "Máy còn đang xê dịch. Kéo tới lúc hình đứng yên.")
            } else if let still, oldLines != nil {
                Button("Vạch vẫn khớp") {
                    Task {
                        await model.keepLines(at: still.time)
                        dismiss()
                    }
                }
                .buttonStyle(.secondary)
            }
            if !isFirst {
                MoreText(["Vạch vàng là lần đánh dấu đang dùng.", "Lần đánh dấu mới áp dụng từ thời điểm bạn chọn trở đi. Phần trước đó giữ như cũ."],
                         title: "Đánh dấu lại thì sao?")
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var title: String {
        if isFirst { return "Chọn lúc không ai che vạch sân" }
        return oldLines == nil || isMoving ? "Máy bị xê dịch? Chọn ngay sau lúc đó" : "Vạch vàng còn khớp không?"
    }

    private var picture: some View {
        ZStack {
            Color.black
            if let still {
                Image(decorative: still.image, scale: 1).resizable()
                CourtLines(lines: linesNow(still.time))
            } else if failed {
                Label("Không đọc được hình ở lúc này. Kéo tới lúc khác.", systemImage: "photo.badge.exclamationmark")
                    .font(.subheadline).foregroundStyle(.white).padding(Space.l)
            } else {
                ProgressView().tint(.white)
            }
        }
        .aspectRatio(16 / 9, contentMode: .fit)
        .roundedPicture()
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
        finders = []
        failed = loaded == nil
        guard let loaded else { return }
        let found = await Task.detached(priority: .userInitiated) {
            loaded.image.gray.map { picture in CameraLens.allCases.map { CourtLineFinder(picture: picture, focal: $0.focal(width: Double(loaded.image.width))) } } ?? []
        }.value
        if !Task.isCancelled { finders = found }
    }

    private func linesNow(_ time: Double) -> [(Point2, Point2)] {
        guard !isFirst, let record = model.bundle?.calibration(at: time) ?? oldLines else { return [] }
        return CourtLines.projected(record)
    }
}
