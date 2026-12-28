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
