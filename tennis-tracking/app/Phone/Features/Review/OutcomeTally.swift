import Foundation
import TennisCore

/// The results of one session. Counts from the first result on, a percentage only when there are enough of them.
struct OutcomeTally: Equatable, Sendable {
    static let minForShare = TennisConfig.unusualMinStrokes

    let counts: [ShotOutcome: Int]
    let total: Int
    /// Missed strokes that can be watched.
    let misses: [StrokeItem]

    init(_ items: [StrokeItem]) {
        counts = items.reduce(into: [:]) { counts, item in
            if let outcome = item.outcome { counts[outcome, default: 0] += 1 }
        }
        total = items.count
        misses = items.filter { $0.outcome?.isMiss == true && $0.tVideo != nil }
    }

    var recorded: Int { counts.values.reduce(0, +) }
    var missing: Int { total - recorded }
    /// Without the ones the player could not see.
    var known: Int { recorded - (counts[.unsure] ?? 0) }

    var shareIn: Double? {
        guard known >= Self.minForShare else { return nil }
        return Double(counts[.in] ?? 0) / Double(known)
    }
}
