import TennisCore

/// How many balls of one kind went in, of those with a clear result. Kinds are never counted together.
struct InRate: Equatable, Sendable {
    let landed: Int
    let known: Int
    /// `nil` with too few of them, or while many strokes have no result: whoever scores only a few picks the misses.
    let share: Double?

    /// `due`: see `ShotRow.isDue`.
    init(_ tally: [ShotOutcome: Int], of due: Int) {
        landed = tally[.in] ?? 0
        known = landed + (tally[.net] ?? 0) + (tally[.out] ?? 0)
        let recorded = tally.values.reduce(0, +)
        let isEnough = known >= TennisConfig.adviceMinStrokes && Double(recorded) >= TennisConfig.adviceScored * Double(due)
        share = isEnough ? Double(landed) / Double(known) : nil
    }
}
