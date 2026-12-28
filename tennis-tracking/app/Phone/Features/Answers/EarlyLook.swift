import Foundation
import TennisCore

/// What the recorded forehands look like long before there are enough for an answer. It counts and compares nothing.
struct EarlyLook: Equatable, Sendable {
    struct Place: Equatable, Sendable {
        let strokes: Int
        /// Metres behind the baseline, the middle one of all.
        let depth: Double
        /// Where the middle half of them were hit.
        let half: ClosedRange<Double>
    }

    struct Places: Equatable, Sendable {
        let landed: Place
        let missed: Place
    }

    static let minForShare = TennisConfig.unusualMinStrokes
    /// A middle of fewer strokes jumps with every new one.
    static let minForPlace = 10

    let tally: [ShotOutcome: Int]
    /// `nil` until both groups have enough strokes with a place.
    let places: Places?
    /// Of the newest session that can be watched again.
    let misses: SessionStrokes?

    init(tally: [ShotOutcome: Int], places: Places? = nil, misses: SessionStrokes? = nil) {
        self.tally = tally
        self.places = places
        self.misses = misses
    }

    /// `nil` when no forehand has a result. `sessions`: oldest first.
    init?(_ sessions: [SessionRows]) {
        let recorded = sessions.flatMap(\.rows).filter { $0.kind == .forehand && $0.outcome != nil }
        guard !recorded.isEmpty else { return nil }
        tally = Dictionary(grouping: recorded.compactMap(\.outcome), by: { $0 }).mapValues(\.count)
        let landed = Self.place(recorded.filter { $0.outcome?.isMiss == false })
        let missed = Self.place(recorded.filter { $0.outcome?.isMiss == true })
        if let landed, let missed { places = Places(landed: landed, missed: missed) } else { places = nil }
        misses = sessions.reversed().lazy.compactMap(Self.misses).first
    }

    /// Without the ones the player could not see.
    var known: Int { landed + (tally[.net] ?? 0) + (tally[.out] ?? 0) }
    var landed: Int { tally[.in] ?? 0 }
    var shareIn: Double? { known >= Self.minForShare ? Double(landed) / Double(known) : nil }

    private static func misses(_ session: SessionRows) -> SessionStrokes? {
        let count = session.rows.filter(isMissedForehand).count
        guard session.hasClips, count > 0 else { return nil }
        return SessionStrokes(id: session.info.sessionID, date: session.info.startedDate, count: count)
    }

    private static func isMissedForehand(_ row: ShotRow) -> Bool { row.kind == .forehand && row.outcome?.isMiss == true }

    private static func place(_ rows: [ShotRow]) -> Place? {
        let depths = rows.compactMap(\.depthM)
        guard depths.count >= minForPlace else { return nil }
        return Place(strokes: depths.count, depth: Stats.median(depths), half: Stats.quantile(depths, 0.25)...Stats.quantile(depths, 0.75))
    }
}
