import CoreGraphics
import Foundation
import Observation
import TennisCore

/// "Which one is you?" at every place where the app lost the wearer, one after another.
@MainActor
@Observable
final class WearerPick {
    let review: ReviewModel
    let places: [Double]
    private(set) var index = 0
    private(set) var still: VideoStill?
    /// Boxes around everyone the app sees in the picture.
    private(set) var people: [CGRect] = []
    /// Two feet, in pixels of the picture.
    private(set) var chosen: CGPoint?
    private(set) var hasFailed = false
    private(set) var isOffGround = false
    private(set) var isDone = false
    /// Video time of the picture that was asked for.
    private(set) var time: Double
    private var replies: [WearerReply] = []
    @ObservationIgnored private var isFinishing = false
    @ObservationIgnored private let url: URL

    init(review: ReviewModel, url: URL, places: [Double]) {
        self.review = review
        self.url = url
        self.places = places
        time = places.first ?? 0
    }

    var hasReplies: Bool { !replies.isEmpty }
    var canGoBack: Bool { time > askedAt }
    private var askedAt: Double { places.indices.contains(index) ? places[index] : 0 }

    func load() async {
        chosen = nil
        hasFailed = false
        let (url, time, frames) = (url, time, review.bundle?.frames ?? [])
        do {
            let result = try await Task.detached {
                let still = try await VideoStill.load(url, at: time, frames: frames)
                return (still, try still.people())
            }.value
            guard !Task.isCancelled else { return }
            (still, people) = result
        } catch {
            guard !Task.isCancelled else { return }
            Log.fail(.analysis, "read one picture", error)
            still = nil
            people = []
            hasFailed = true
        }
    }

    func move(_ seconds: Double) {
        time = min(review.videoStart + review.duration, max(askedAt, time + seconds))
    }

    /// A tap on the picture. Far players are only a few points wide, so a near miss of `slack` pixels still counts.
    func tap(_ point: CGPoint, slack: CGFloat) {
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

    func answerAbsent() async { await answer([SessionWork.WearerAnswer(tVideo: askedAt, position: nil)]) }

    private func answer(_ answers: [SessionWork.WearerAnswer]) async {
        replies.append(WearerReply(askedAt: askedAt, answers: answers))
        guard index + 1 < places.count else { return await finish() }
        index += 1
        time = askedAt
    }

    /// Places left for later keep their question.
    func finish() async {
        guard !isFinishing else { return }
        isFinishing = true
        if hasReplies { await review.answerWearer(replies) }
        isDone = true
    }
}
