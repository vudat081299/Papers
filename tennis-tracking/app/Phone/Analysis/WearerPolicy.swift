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

    /// Closer than this, two people are still passing each other.
    static let apart = 1.5
    /// How often the whole picture is searched while the wearer is in sight, to know who else is there.
    static let lookAroundSeconds = 10.0
    /// Somebody seen on the wearer's half may still be around for this long.
    static let companySeconds = 300.0

    enum Decision: Equatable, Sendable {
        case keepLooking
        case resume(Point2)
        case ask
    }

    /// Who else is on the wearer's half: the reason why the only person in the picture may be somebody else.
    struct Company: Codable, Equatable, Sendable {
        /// Most people seen at once, the wearer included.
        var count = 1
        var tVideo = 0.0
        /// The wearer and somebody else came together, and the one followed since then may be the other.
        var isMixedUp = false

        mutating func saw(_ people: [Point2], onHalfOf wearer: Point2, at now: Double) {
            let count = people.filter { isNearCourt($0) && isNear($0) == isNear(wearer) }.count
            if count >= self.count || now - tVideo > companySeconds { (self.count, tVideo) = (max(1, count), now) }
        }
    }

    /// `known`: those of `people` who are surely not the wearer.
    static func decide(lastSeen: (t: Double, point: Point2)?, absentSince: Double?, now: Double, people: [Point2],
                       known: [Point2] = [], company: Company = Company()) -> Decision {
        let playing = people.filter(isNearCourt)
        guard !playing.isEmpty else { return .keepLooking }
        if let absentSince, now - absentSince < askAfterSeconds { return .keepLooking }
        guard let lastSeen else { return .ask }
        guard now - lastSeen.t <= askAfterSeconds else { return .ask }
        let sameHalf = playing.filter { isNear($0) == isNear(lastSeen.point) }
        if now - lastSeen.t > resumeWithinSeconds { return sameHalf.isEmpty ? .keepLooking : .ask }
        // While somebody is out of the picture, the only stranger may be anyone.
        guard sameHalf.count >= company.count else { return .keepLooking }
        let reach = TennisConfig.trackGateBase + TennisConfig.trackGateSpeed * (now - lastSeen.t)
        let possible = sameHalf.filter { !known.contains($0) && $0.distance(to: lastSeen.point) <= reach }
        if possible.count == 1 { return .resume(possible[0]) }
        return possible.isEmpty ? .keepLooking : .ask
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
