import Foundation
import TennisCore

/// Every stroke of every session with its group and how fast the wrist turned into the ball, as the answers over the season need them.
struct SeasonStrokes: Sendable {
    struct Season: Sendable {
        var sessions: [SeasonSession] = []
        var ways: [HandKind: KindWays] = [:]
        /// The same groups, as the advice takes them.
        var adviceWays: StrokeWays.Ways = [:]
    }

    private let ways: StrokeWays

    init(library: SessionLibrary) { ways = StrokeWays(library: library) }

    /// `sessions`: oldest first.
    func season(_ sessions: [SessionRows]) async -> Season {
        let learned = await ways.learned(sessions.map(\.info))
        return Season(sessions: sessions.map { $0.season(learned.traits[$0.info.sessionID] ?? [:]) }, ways: learned.kinds, adviceWays: learned.advice)
    }
}

extension SessionRows {
    /// `traits`: by stroke, of those whose curve is known.
    func season(_ traits: [String: StrokeWays.Trait] = [:]) -> SeasonSession {
        SeasonSession(startedAt: info.startedDate ?? .distantPast, drill: drill,
                      strokes: adviceStrokes().map { SeasonStroke($0, group: traits[$0.id]?.group, turnDPS: traits[$0.id]?.turnDPS) })
    }
}
