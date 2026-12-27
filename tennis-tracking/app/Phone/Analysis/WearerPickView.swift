import SwiftUI
import TennisCore

/// "Which one is you?" on every frame where the app lost the wearer, one after another.
@MainActor
struct WearerPickView: View {
    let model: ReviewModel
    let url: URL
    let places: [Double]
    @State private var index = 0
    @State private var replies: [WearerReply] = []
    @State private var time: Double
    @State private var still: VideoStill?
    @State private var people: [CGRect] = []
    @State private var chosen: CGPoint?
    @State private var failed = false
    @State private var notOnGround = false
    @Environment(\.dismiss) private var dismiss

    init(model: ReviewModel, url: URL, places: [Double]) {
        self.model = model
        self.url = url
        self.places = places
        _time = State(initialValue: places.first ?? 0)
    }

    private var askedAt: Double { places.indices.contains(index) ? places[index] : 0 }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    picture
                    VStack(spacing: 12) {
                        if places.count > 1 { Text("Chỗ \(index + 1) trên \(places.count)").font(.headline) }
                        Text("Chạm vào người đeo Watch. Nếu không có khung vàng quanh bạn, hãy chạm vào chỗ hai bàn chân.")
                            .font(.subheadline).foregroundStyle(.secondary)
                        if notOnGround { Notice(level: .warning, text: "Chỗ này không nằm trên mặt sân. Hãy chạm vào hai bàn chân.") }
                        HStack(spacing: 20) {
                            Button("Lùi 10 giây", systemImage: "gobackward.10") { move(-10) }.disabled(time <= askedAt)
                            Button("Lùi 1 giây", systemImage: "gobackward") { move(-1) }.disabled(time <= askedAt)
                            Spacer()
                            Text(Format.clock(time - model.videoStart)).monospacedDigit()
                            Spacer()
                            Button("Tiến 1 giây", systemImage: "goforward") { move(1) }
                            Button("Tiến 10 giây", systemImage: "goforward.10") { move(10) }
                        }
                        .labelStyle(.iconOnly)
                        .font(.title3)
                        .frame(minHeight: Theme.minTouch)
                        Button("Đây là tôi") { confirm() }.buttonStyle(.primary).disabled(chosen == nil)
                        Button("Tôi không có trong hình") {
                            answer([SessionWork.WearerAnswer(tVideo: askedAt, position: nil)])
                        }
                        .frame(minHeight: Theme.minTouch)
                    }
                    .padding(.horizontal, 16)
                }
            }
            .navigationTitle("Đâu là bạn?")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button(replies.isEmpty ? "Để sau" : "Lưu và để sau") { finish() } } }
        }
        // Answers already given are kept through the button, not lost with a swipe.
        .interactiveDismissDisabled(!replies.isEmpty)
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
        var answers = [SessionWork.WearerAnswer(tVideo: max(askedAt, still.time), position: position)]
        // Moved on to a later frame, so not in the picture before it. The nearest key frame alone can be 0.25 s late.
        if still.time > askedAt + 0.3 { answers.insert(SessionWork.WearerAnswer(tVideo: askedAt, position: nil), at: 0) }
        answer(answers)
    }

    private func answer(_ answers: [SessionWork.WearerAnswer]) {
        replies.append(WearerReply(askedAt: askedAt, answers: answers))
        guard index + 1 < places.count else { return finish() }
        index += 1
        time = askedAt
    }

    /// Places left for later keep their question.
    private func finish() {
        guard !replies.isEmpty else { return dismiss() }
        Task {
            await model.answerWearer(replies)
            dismiss()
        }
    }
}
