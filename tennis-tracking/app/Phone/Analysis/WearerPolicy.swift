import Foundation
import TennisCore

/// When the player is lost: pick them up again only when there is no real doubt, otherwise ask.
enum WearerPolicy {
    /// Longer than this and the players may have changed ends, so nobody is assumed to be the wearer.
    static let resumeWithinSeconds = 20.0
    /// After this long anyone on court is worth a question, wherever they stand.
    static let askAfterSeconds = 60.0
    /// How far beyond the lines someone still counts as playing here, metres.
    static let margin = 8.0

    enum Decision: Equatable, Sendable {
        case keepLooking
        case resume(Point2)
        case ask
    }

    static func decide(lastSeen: (t: Double, point: Point2)?, absentSince: Double?, now: Double, people: [Point2]) -> Decision {
        let playing = people.filter(isNearCourt)
        guard !playing.isEmpty else { return .keepLooking }
        if let absentSince, now - absentSince < askAfterSeconds { return .keepLooking }
        guard let lastSeen else { return .ask }
        guard now - lastSeen.t <= askAfterSeconds else { return .ask }
        let sameHalf = playing.filter { isNear($0) == isNear(lastSeen.point) }
        let reach = TennisConfig.trackGateBase + TennisConfig.trackGateSpeed * (now - lastSeen.t)
        if now - lastSeen.t > resumeWithinSeconds { return sameHalf.isEmpty ? .keepLooking : .ask }
        guard sameHalf.count == 1, sameHalf[0].distance(to: lastSeen.point) <= reach else { return .keepLooking }
        return .resume(sameHalf[0])
    }

    /// Whom to follow, without counting it, while the player has not said who the wearer is.
    static func guess(lastSeen: Point2?, people: [Point2]) -> Point2? {
        let playing = people.filter(isNearCourt)
        guard let lastSeen else { return playing.first }
        let sameHalf = playing.filter { isNear($0) == isNear(lastSeen) }
        return (sameHalf.isEmpty ? playing : sameHalf).min { $0.distance(to: lastSeen) < $1.distance(to: lastSeen) }
    }

    static func isNearCourt(_ point: Point2) -> Bool {
        point.x > -margin && point.x < Court.length + margin && point.y > -margin / 2 && point.y < Court.width + margin / 2
    }

    private static func isNear(_ point: Point2) -> Bool { point.x < Court.length / 2 }
}

/// What the player said about one place in the video.
struct WearerReply: Equatable, Sendable {
    var askedAt: Double
    var answers: [SessionWork.WearerAnswer]

    /// The same person on the same frame lands on the same spot; this only allows for a finger instead of a box.
    static let sameSpot = 1.0

    /// Where the guess was right, its track counts at once. "Not in the picture" drops the whole track; whoever came after it
    /// has a question of their own. From the first other person shown the video is looked at again.
    static func apply(_ replies: [WearerReply], to work: inout SessionWork, positions: inout [PositionRecord]) {
        var again = Double.infinity
        for reply in replies {
            work.wearer.removeAll { old in reply.answers.contains { $0.tVideo == old.tVideo } }
            work.wearer += reply.answers
            guard let index = work.unsure.firstIndex(where: { $0.tVideo == reply.askedAt }) else {
                again = min(again, reply.askedAt)
                continue
            }
            let place = work.unsure.remove(at: index)
            guard reply.answers.count == 1, let own = reply.answers[0].position else {
                let last = work.wearer.lastIndex { $0.tVideo == reply.askedAt && $0.position == nil }
                if let last { work.wearer[last].absentUntil = reply.answers.dropFirst().first?.tVideo ?? place.track.last?.tVideo }
                if reply.answers.count > 1 { again = min(again, reply.askedAt) }
                continue
            }
            let shown = reply.answers[0].tVideo
            let guess = place.track.min { abs($0.tVideo - shown) < abs($1.tVideo - shown) }?.point
            if let guess, own.distance(to: guess) <= sameSpot {
                let times = Set(place.track.map(\.tVideo))
                positions.removeAll { times.contains($0.tVideo) }
                positions += place.track
            } else {
                again = min(again, reply.askedAt)
            }
        }
        work.wearer.sort { $0.tVideo < $1.tVideo }
        if again < .infinity {
            work.positionsDone = false
            work.askingAt = nil
            work.locatedUntil = work.locatedUntil.map { min($0, again) }
            work.unsure.removeAll { $0.tVideo >= again }
            positions.removeAll { $0.tVideo >= again }
        }
        positions.sort { $0.tVideo < $1.tVideo }
    }
}
