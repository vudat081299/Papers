import SwiftUI
import TennisCore

/// "Which one is you?" on a frame where the app lost the wearer.
@MainActor
struct WearerPickView: View {
    let model: ReviewModel
    let url: URL
    let askedAt: Double
    @State private var time: Double
    @State private var still: VideoStill?
    @State private var people: [CGRect] = []
    @State private var chosen: CGPoint?
    @State private var failed = false
    @State private var notOnGround = false
    @Environment(\.dismiss) private var dismiss

    init(model: ReviewModel, url: URL, askedAt: Double) {
        self.model = model
        self.url = url
        self.askedAt = askedAt
        _time = State(initialValue: askedAt)
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    picture
                    VStack(spacing: 12) {
                        Text("Chạm vào người đeo Watch. Nếu không có khung vàng quanh bạn, hãy chạm vào chỗ hai bàn chân.")
                            .font(.subheadline).foregroundStyle(.secondary)
                        if notOnGround { Notice(level: .warning, text: "Chỗ này không nằm trên mặt sân. Hãy chạm vào hai bàn chân.") }
                        HStack {
                            Button("Lùi 1 giây", systemImage: "gobackward") { move(-1) }.disabled(time - 1 < askedAt)
                            Spacer()
                            Text(Format.clock(time - model.videoStart)).monospacedDigit()
                            Spacer()
                            Button("Tiến 1 giây", systemImage: "goforward") { move(1) }
                        }
                        .labelStyle(.iconOnly)
                        .font(.title3)
                        .frame(minHeight: Theme.minTouch)
                        Button("Đây là tôi") { confirm() }.buttonStyle(.primary).disabled(chosen == nil)
                        Button("Tôi không có trong hình") {
                            finish([SessionWork.WearerAnswer(tVideo: askedAt, position: nil)])
                        }
                        .frame(minHeight: Theme.minTouch)
                    }
                    .padding(.horizontal, 16)
                }
            }
            .navigationTitle("Đâu là bạn?")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Huỷ") { dismiss() } } }
        }
        .task(id: time) { await load() }
    }

    @ViewBuilder private var picture: some View {
        if let still {
            GeometryReader { proxy in
                let scale = proxy.size.width / CGFloat(still.image.width)
                ZStack(alignment: .topLeading) {
                    Image(decorative: still.image, scale: 1).resizable()
                    ForEach(Array(people.enumerated()), id: \.offset) { index, box in
                        let isChosen = chosen.map { $0 == foot(box) } ?? false
                        RoundedRectangle(cornerRadius: 4)
                            .strokeBorder(isChosen ? Color.green : .yellow, lineWidth: isChosen ? 4 : 2)
                            .frame(width: max(8, box.width * scale), height: max(8, box.height * scale))
                            .position(x: box.midX * scale, y: box.midY * scale)
                            .accessibilityElement()
                            .accessibilityLabel("Người thứ \(index + 1), ở \(box.midX < CGFloat(still.image.width) / 2 ? "bên trái" : "bên phải") hình")
                            .accessibilityAddTraits(isChosen ? [.isButton, .isSelected] : .isButton)
                            .accessibilityAction { chosen = foot(box) }
                    }
                    if let chosen {
                        Image(systemName: "arrowtriangle.down.fill").foregroundStyle(.green).shadow(radius: 2)
                            .position(x: chosen.x * scale, y: chosen.y * scale - 8)
                            .accessibilityHidden(true)
                    }
                }
                .contentShape(Rectangle())
                .onTapGesture { location in
                    notOnGround = false
                    let point = CGPoint(x: location.x / scale, y: location.y / scale)
                    // Far players are only a few points wide, so a near miss still counts.
                    let slack = 22 / scale
                    let hit = people.filter { $0.insetBy(dx: -slack, dy: -slack).contains(point) }
                        .min { hypot($0.midX - point.x, $0.midY - point.y) < hypot($1.midX - point.x, $1.midY - point.y) }
                    chosen = hit.map(foot) ?? point
                }
            }
            .aspectRatio(CGFloat(still.image.width) / CGFloat(still.image.height), contentMode: .fit)
        } else {
            Group {
                if failed { ContentUnavailableView("Không đọc được hình ở lúc này", systemImage: "photo.badge.exclamationmark") } else { ProgressView() }
            }
            .frame(maxWidth: .infinity)
            .aspectRatio(16 / 9, contentMode: .fit)
        }
    }

    private func foot(_ box: CGRect) -> CGPoint { CGPoint(x: box.midX, y: box.maxY) }

    private func move(_ seconds: Double) {
        let end = model.videoStart + (model.bundle?.videoDuration ?? 0)
        time = min(end, max(askedAt, time + seconds))
    }

    private func load() async {
        chosen = nil
        failed = false
        let (url, time, frames) = (url, time, model.bundle?.frames ?? [])
        do {
            let result = try await Task.detached {
                let still = try await VideoStill.load(url, at: time, frames: frames)
                return (still, try still.people())
            }.value
            guard !Task.isCancelled else { return }
            still = result.0
            people = result.1
        } catch {
            guard !Task.isCancelled else { return }
            still = nil
            people = []
            failed = true
        }
    }

    private func confirm() {
        guard let chosen, let still, let calibration = model.bundle?.calibration(at: still.time),
              let map = Homography(m: calibration.homography) else { return }
        let scale = calibration.imageWidth / Double(still.image.width)
        let foot = Point2(x: chosen.x * scale, y: chosen.y * scale)
        guard map.isBelowHorizon(image: foot) else {
            notOnGround = true
            return
        }
        let position = map.toCourt(foot)
        // The first answer closes the question even when the player moved on to a later frame.
        var answers = [SessionWork.WearerAnswer(tVideo: max(askedAt, still.time), position: position)]
        if still.time > askedAt { answers.insert(SessionWork.WearerAnswer(tVideo: askedAt, position: nil), at: 0) }
        finish(answers)
    }

    private func finish(_ answers: [SessionWork.WearerAnswer]) {
        Task {
            await model.answerWearer(at: askedAt, answers)
            dismiss()
        }
    }
}
