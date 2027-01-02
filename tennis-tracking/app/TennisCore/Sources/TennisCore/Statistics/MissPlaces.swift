import Foundation

/// From where one kind of stroke with one hand is missed.
public struct MissPlaces: Equatable, Sendable {
    /// Why no rate can be told: most sessions are scored only in part; too few strokes with a result; none with a place.
    public enum Missing: String, Codable, Sendable { case scored, results, video }

    public struct Zone: Equatable, Sendable {
        public let zone: StandingZone
        public let count: MissCount
        /// `nil` with too few strokes here, or when something is missing for the whole kind.
        public let rate: Double?
    }

    public let own: HandKind
    public let missing: Missing?
    /// From the court back.
    public let zones: [Zone]
}

extension Advice {
    /// The forehands and backhands of the strokes that the advice looks at: the picture and the advice must not tell two stories.
    /// Every hand that has played, both kinds.
    public static func places(_ sessions: [[AdviceStroke]]) -> [MissPlaces] {
        let recent = recent(sessions), played = Hand.allCases.filter { hand in recent.contains { $0.first?.hand == hand } }
        return (played.isEmpty ? [.right] : played).flatMap { hand in
            [StrokeKind.forehand, .backhand].map { places(HandKind(hand: hand, kind: $0), recent, sessions) }
        }
    }

    private static func places(_ own: HandKind, _ recent: [[AdviceStroke]], _ sessions: [[AdviceStroke]]) -> MissPlaces {
        func mine(_ strokes: [AdviceStroke]) -> [AdviceStroke] { strokes.filter { $0.hand == own.hand && $0.kind == own.kind } }
        let counted = recent.map { mine($0).filter { $0.zone != nil } }.filter { !$0.isEmpty }, strokes = Array(counted.joined())
        let every = sessions.map(mine).filter { !$0.isEmpty }, clear = every.filter { $0.contains { $0.isMiss != nil } }, whole = clear.filter(isScored).count
        let missing: MissPlaces.Missing?
        if counted.count < TennisConfig.askHintSessions, clear.count - whole >= max(TennisConfig.askHintSessions, whole) {
            missing = .scored  // the few sessions that count may be those with many misses
        } else if strokes.count >= TennisConfig.adviceMinStrokes {
            missing = nil
        } else {
            missing = every.joined().contains { $0.zone != nil } || !recent.contains { !mine($0).isEmpty } ? .results : .video
        }
        return MissPlaces(own: own, missing: missing, zones: StandingZone.allCases.map { zone in
            let here = strokes.filter { $0.zone == zone }, count = MissCount(strokes: here.count, misses: here.filter { $0.isMiss == true }.count)
            return MissPlaces.Zone(zone: zone, count: count, rate: missing == nil && count.strokes >= TennisConfig.adviceMinStrokes ? count.share : nil)
        })
    }
}
