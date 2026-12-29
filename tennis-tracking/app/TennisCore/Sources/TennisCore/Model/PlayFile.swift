/// A part of the film with a ball in play. Times are on the video clock.
public struct PlayRecord: Codable, Equatable, Sendable {
    public var startT: Double
    public var endT: Double
    /// Sounds of a ball in it.
    public var hits: Int
    /// Strokes of the Watch in it.
    public var strokes: Int
    /// `false` for a single sound, which may have been anything.
    public var sure: Bool

    public init(startT: Double, endT: Double, hits: Int, strokes: Int, sure: Bool) {
        self.startT = startT; self.endT = endT; self.hits = hits; self.strokes = strokes; self.sure = sure
    }

    enum CodingKeys: String, CodingKey { case startT = "start_t", endT = "end_t", hits, strokes, sure }
}

/// `plays.json`; can be deleted and made again.
public struct PlayFile: Codable, Equatable, Sendable {
    /// Constants the run used, by name; when they change the plays are found again.
    public var config: [String: Double]
    /// Every sound that may be a ball, before any was left out.
    public var hits: [Double]
    public var plays: [PlayRecord]

    public init(config: [String: Double] = PlayFile.currentConfig, hits: [Double], plays: [PlayRecord]) {
        self.config = config; self.hits = hits; self.plays = plays
    }

    public static let currentConfig: [String: Double] = [
        "play_before": TennisConfig.playBefore,
        "play_after": TennisConfig.playAfter,
        "play_min_gap": TennisConfig.playMinGap,
        "play_people_reach": TennisConfig.playPeopleReach
    ]
}
