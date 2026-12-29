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
    /// Somebody new counts once seen again this long after the first time: one picture may show two boxes for one person.
    static let confirmSeconds = 0.2
    /// Not seen again for this long with the wearer in sight: there was nobody.
    static let forgetSeconds = 1.0

    /// Filmed from the net, a player who comes forward leaves the picture under the phone. After so long it was no volley:
    /// the players may be changing ends, and the next one in the picture is the opponent.
    static let volleySeconds = 3.0

    enum Decision: Equatable, Sendable {
        case keepLooking
        case resume(Point2)
        case ask
    }

    /// Who else is on the wearer's half: the reason why the only person in the picture may be somebody else.
    struct Company: Codable, Equatable, Sendable {
        /// More boxes than people known: somebody new, or two boxes for one person.
        struct Suspicion: Codable, Equatable, Sendable {
            /// Those who stand clear of each other. Two boxes closer than that may be one person.
            var count: Int
            /// First and last time seen.
            var since: Double
            var tVideo: Double
            /// From here on the one followed may be the new one.
            var mixedUpSince: Double?

            /// With the wearer in sight and nobody else. Not so fast when the one in sight may be the newcomer,
            /// unless that was only a flicker.
            func isOver(at now: Double) -> Bool {
                let mayBeInSight = mixedUpSince != nil && tVideo - since >= confirmSeconds
                return now - tVideo > (mayBeInSight ? companySeconds : forgetSeconds)
            }
        }

        /// Most people seen at once, the wearer included.
        var count = 1
        var tVideo = 0.0
        /// The wearer and somebody else came together, and the one followed since then may be the other.
        var isMixedUp = false
        var suspicion: Suspicion?

        /// While in doubt somebody is there: better a blank than the wrong person.
        var possible: Int { max(count, suspicion?.count ?? 1) }

        /// The whole picture should be searched soon.
        func needsLook(at now: Double) -> Bool { isMixedUp || suspicion.map { now - $0.tVideo <= forgetSeconds } ?? false }

        /// `isWearerThere`: the wearer is one of `people`, so whoever is missing is really missing.
        mutating func saw(_ people: [Point2], onHalfOf wearer: Point2, at now: Double, isWearerThere: Bool) {
            let half = WearerPolicy.sameHalf(people, as: wearer)
            let seen = max(1, half.count)
            guard seen > count else {
                if isWearerThere, suspicion?.isOver(at: now) ?? false { suspicion = nil }
                if seen == count || now - tVideo > companySeconds { (count, tVideo) = (seen, now) }
                return
            }
            let clear = WearerPolicy.clear(half)
            guard var newcomer = suspicion else { return suspicion = Suspicion(count: clear, since: now, tVideo: now) }
            (newcomer.count, newcomer.tVideo) = (max(clear, newcomer.count), now)
            suspicion = newcomer
            guard clear > count, now - newcomer.since >= confirmSeconds else { return }
            (count, tVideo, suspicion) = (clear, now, nil)
            isMixedUp = isMixedUp || newcomer.mixedUpSince != nil
        }

        func isComplete(_ people: [Point2], onHalfOf wearer: Point2) -> Bool { WearerPolicy.sameHalf(people, as: wearer).count >= count }

        /// The one followed may be somebody else, if there is anybody else.
        mutating func doubt(at now: Double) {
            if count > 1 { isMixedUp = true } else if suspicion?.mixedUpSince == nil { suspicion?.mixedUpSince = now }
        }
    }

    private static func sameHalf(_ people: [Point2], as wearer: Point2) -> [Point2] {
        people.filter { isNearCourt($0) && isNear($0) == isNear(wearer) }
    }

    /// How many of `people` stand clear of each other.
    private static func clear(_ people: [Point2]) -> Int {
        people.reduce(into: [Point2]()) { kept, person in
            if kept.allSatisfy({ $0.distance(to: person) >= apart }) { kept.append(person) }
        }.count
    }

    /// `known`: those of `people` who are surely not the wearer.
    static func decide(lastSeen: (t: Double, point: Point2)?, absentSince: Double?, now: Double, people: [Point2],
                       known: [Point2] = [], company: Company = Company(), place: CameraPlace = .corner) -> Decision {
        let playing = people.filter(isNearCourt)
        guard !playing.isEmpty else { return .keepLooking }
        if let absentSince, now - absentSince < askAfterSeconds { return .keepLooking }
        guard let lastSeen else { return .ask }
        guard now - lastSeen.t <= askAfterSeconds else { return .ask }
        let sameHalf = playing.filter { isNear($0) == isNear(lastSeen.point) }
        let mayHaveChangedEnds = place == .net && lastSeen.point.x > Court.serviceLine && now - lastSeen.t > volleySeconds
        if mayHaveChangedEnds || now - lastSeen.t > resumeWithinSeconds { return sameHalf.isEmpty ? .keepLooking : .ask }
        // While somebody is out of the picture, the only stranger may be anyone.
        guard sameHalf.count >= company.possible else { return .keepLooking }
        let reach = TennisConfig.trackGateBase + TennisConfig.trackGateSpeed * (now - lastSeen.t)
        let possible = sameHalf.filter { !known.contains($0) && $0.distance(to: lastSeen.point) <= reach }
        if possible.count == 1 { return .resume(possible[0]) }
        // A second box on one picture is no second person yet.
        return possible.isEmpty || company.count == 1 ? .keepLooking : .ask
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
