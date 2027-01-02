import Foundation

/// How far an answer has been worked out. It moves only at milestones (240, 480, 960 strokes, then every 960), so that one more session does not change it.
public struct SeasonLook: Equatable, Sendable {
    /// Sessions that the answer covers: up to the last milestone, or every one before the first.
    public let sessions: Int
    /// The strokes of those; 0 before the first milestone.
    public let at: Int
    /// How many there are by now.
    public let have: Int
    public let next: Int

    public var isEarly: Bool { at == 0 }
    /// Strokes until seeing nothing means something.
    var missing: Int { max(0, TennisConfig.adviceEnough - have) }

    /// `counts`: the strokes of each session that count, the oldest first. `least`: sessions before the first milestone.
    init(_ counts: [Int], least: Int) {
        var (sessions, at, have, next, seen) = (counts.count, 0, 0, TennisConfig.adviceLook, 0)
        for (index, count) in counts.enumerated() {
            have += count
            if count > 0 { seen += 1 }
            guard have >= next, seen >= least else { continue }
            (sessions, at) = (index + 1, have)
            while next <= have { next += min(next, TennisConfig.adviceEnough) }
        }
        (self.sessions, self.at, self.have, self.next) = (sessions, at, have, next)
    }
}
