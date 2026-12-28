import Foundation

/// How often each difference between the two ways comes up when only chance decides which block belongs to which way: columns to draw.
public struct TrialChance: Equatable, Sendable {
    static let maxColumns = 45

    /// Shuffles in each column, from the smallest difference to the largest.
    public let counts: [Int]
    /// The difference in the middle of the first column.
    public let first: Double
    public let width: Double

    public init(counts: [Int], first: Double, width: Double) {
        self.counts = counts; self.first = first; self.width = width
    }

    /// The observed difference stands in the middle of a column. Equal blocks only allow differences a whole number of steps away from it,
    /// so a column spans an odd number of steps: no difference then falls on an edge.
    init(_ shuffled: [Double], around observed: Double, step: Double) {
        let low = min(observed, shuffled.min() ?? observed)
        let high = max(observed, shuffled.max() ?? observed)
        var steps = 1.0
        while (high - low) / (step * steps) > Double(Self.maxColumns - 2) { steps += 2 }
        let width = step * steps
        func column(_ difference: Double) -> Int { Int(((difference - observed) / width).rounded()) }
        let start = column(low)
        var counts = [Int](repeating: 0, count: column(high) - start + 1)
        for difference in shuffled { counts[column(difference) - start] += 1 }
        self.init(counts: counts, first: observed + Double(start) * width, width: width)
    }

    public func difference(_ column: Int) -> Double { first + Double(column) * width }
}
