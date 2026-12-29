import Foundation
import TennisCore

/// The results of some strokes of one session. Counts from the first result on, a percentage only when there are enough of them.
struct OutcomeTally: Equatable, Sendable {
    let counts: [ShotOutcome: Int]
    let total: Int
    /// Missed strokes that can be watched.
    let misses: [StrokeItem]

    init(_ items: [StrokeItem]) {
        counts = items.reduce(into: [:]) { counts, item in
            if let outcome = item.outcome { counts[outcome, default: 0] += 1 }
        }
        total = items.count
        misses = items.filter { $0.outcome?.isMiss == true && $0.isFilmed }
    }

    var recorded: Int { counts.values.reduce(0, +) }
    var missing: Int { total - recorded }
    /// Only for strokes of one kind.
    var rate: InRate { InRate(counts, of: total) }
}
