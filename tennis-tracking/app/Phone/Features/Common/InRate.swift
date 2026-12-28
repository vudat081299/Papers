import TennisCore

/// How many balls went in, of those with a clear result.
struct InRate: Equatable, Sendable {
    let landed: Int
    let known: Int

    init(_ tally: [ShotOutcome: Int]) {
        landed = tally[.in] ?? 0
        known = landed + (tally[.net] ?? 0) + (tally[.out] ?? 0)
    }

    init(forehandsOf rows: [ShotRow]) {
        self.init(Dictionary(grouping: rows.filter { $0.kind == .forehand }.compactMap(\.outcome), by: { $0 }).mapValues(\.count))
    }

    /// `nil` with too few of them: every new stroke would make it jump.
    var share: Double? { known < TennisConfig.unusualMinStrokes ? nil : Double(landed) / Double(known) }
}
