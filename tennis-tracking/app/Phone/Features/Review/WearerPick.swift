import CoreGraphics
import Foundation
import Observation
import TennisCore

/// "Which one is you?" at every place where the app lost the wearer, one after another.
@MainActor
@Observable
final class WearerPick {
    enum Stage { case opening, searching, ready, failed }

    let review: ReviewModel
    let places: [Double]
    private(set) var index = 0
    private(set) var stage = Stage.opening
    /// The last picture stays while the next one opens.
    private(set) var still: VideoStill?
    /// Boxes around everyone the app sees in the picture. They come later than the picture, which can be tapped without them.
    private(set) var people: [CGRect] = []
    /// Two feet, in pixels of the picture.
    private(set) var chosen: CGPoint?
    private(set) var isOffGround = false
    private(set) var isDone = false
    /// Video time of the picture that was asked for.
    private(set) var time: Double
    private var replies: [WearerReply] = []
    @ObservationIgnored private var isFinishing = false
    @ObservationIgnored private let url: URL
    @ObservationIgnored private let find: @Sendable (VideoStill) async -> [CGRect]

    init(review: ReviewModel, url: URL, places: [Double], find: @escaping @Sendable (VideoStill) async -> [CGRect] = { await $0.people() }) {
        self.review = review
        self.url = url
        self.places = places
        self.find = find
        time = places.first ?? 0
    }

    var hasReplies: Bool { !replies.isEmpty }
    var canGoBack: Bool { time > askedAt }
    private var askedAt: Double { places.indices.contains(index) ? places[index] : 0 }

    /// For the picture at `time`. Cancelled when another one is asked for, or the screen closes.
    func load() async {
        stage = .opening
        chosen = nil
        people = []
        do {
            let opened = try await VideoStill.load(url, at: time, frames: review.bundle?.frames ?? [])
            guard !Task.isCancelled else { return }
            still = opened
            stage = .searching
            let found = await find(opened)
            guard !Task.isCancelled else { return }
            people = found
            stage = .ready
        } catch {
            guard !Task.isCancelled else { return }
            Log.fail(.analysis, "read one picture", error)
            still = nil
            stage = .failed
        }
    }

    func move(_ seconds: Double) {
        time = min(review.videoStart + review.duration, max(askedAt, time + seconds))
    }

    /// A tap on the picture. Far players are only a few points wide, so a near miss of `slack` pixels still counts.
    func tap(_ point: CGPoint, slack: CGFloat) {
        // Still the picture before.
        guard stage != .opening else { return }
        let hit = people.filter { $0.insetBy(dx: -slack, dy: -slack).contains(point) }
            .min { hypot($0.midX - point.x, $0.midY - point.y) < hypot($1.midX - point.x, $1.midY - point.y) }
        choose(hit.map(Self.foot) ?? point)
    }

    func choose(_ foot: CGPoint) {
        isOffGround = false
        chosen = foot
    }

    static func foot(_ box: CGRect) -> CGPoint { CGPoint(x: box.midX, y: box.maxY) }

    func confirm() async {
        guard let chosen, let still, let calibration = review.bundle?.calibration(at: still.time),
              let map = Homography(m: calibration.homography) else { return }
        let scale = calibration.imageWidth / Double(still.image.width)
        let foot = Point2(x: chosen.x * scale, y: chosen.y * scale)
        guard map.isBelowHorizon(image: foot) else { return isOffGround = true }
        var answers = [SessionWork.WearerAnswer(tVideo: max(askedAt, still.time), position: map.toCourt(foot))]
        // Moved on to a later frame, so not in the picture before it. The nearest key frame alone can be 0.25 s late.
        if still.time > askedAt + 0.3 { answers.insert(SessionWork.WearerAnswer(tVideo: askedAt, position: nil), at: 0) }
        await answer(answers)
    }

    var canUndo: Bool { index > 0 }

    /// Back to the place before, whose answer is asked for again.
    func undo() {
        guard canUndo else { return }
        replies.removeLast()
        index -= 1
        time = askedAt
    }

    func answerAbsent() async { await answer([SessionWork.WearerAnswer(tVideo: askedAt, position: nil)]) }

    private func answer(_ answers: [SessionWork.WearerAnswer]) async {
        replies.append(WearerReply(askedAt: askedAt, answers: answers))
        guard index + 1 < places.count else { return await finish() }
        index += 1
        time = askedAt
    }

    /// The strokes can be watched without places. Answers already given stay.
    func skip() async {
        guard !isFinishing else { return }
        isFinishing = true
        if hasReplies { await review.answerWearer(replies) }
        await review.skipPositions()
        isDone = true
    }

    /// The analysis has not gone past the first question; later ones only leave gaps.
    var holdsUpAnalysis: Bool { review.bundle?.work.positionsDone != true }

    /// Places left for later keep their question.
    func finish() async {
        guard !isFinishing else { return }
        isFinishing = true
        if hasReplies { await review.answerWearer(replies) }
        isDone = true
    }
}

extension PictureZoom {
    /// Where a point of the whole picture is seen, both measured from its upper left corner.
    func shown(_ point: CGPoint, in size: CGSize) -> CGPoint {
        CGPoint(x: size.width / 2 + (point.x - size.width / 2) * scale + offset.width, y: size.height / 2 + (point.y - size.height / 2) * scale + offset.height)
    }

    /// The point of the whole picture that is seen here.
    func source(of point: CGPoint, in size: CGSize) -> CGPoint {
        CGPoint(x: size.width / 2 + (point.x - offset.width - size.width / 2) / scale, y: size.height / 2 + (point.y - offset.height - size.height / 2) / scale)
    }
}
