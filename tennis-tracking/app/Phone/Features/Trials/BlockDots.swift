import Foundation
import TennisCore

/// Every block of a trial over the number of balls it brought in, out of the strokes a block has.
struct BlockDots: Equatable, Sendable {
    /// How many blocks brought in each number of balls.
    let new: [Int: Int]
    let old: [Int: Int]
    /// The numbers along the axis.
    let numbers: ClosedRange<Int>
    /// Some block has more or fewer clear results than planned, so it stands where its share of balls in puts it.
    let isByShare: Bool

    private static let fewestNumbers = 6

    init(_ blocks: [TrialBlock], strokesPerBlock: Int) {
        func count(_ arm: String) -> [Int: Int] {
            blocks.filter { $0.arm == arm && $0.total > 0 }.reduce(into: [:]) { counts, block in
                let number: Double = Double(block.in * strokesPerBlock) / Double(block.total)
                counts[Int(number.rounded()), default: 0] += 1
            }
        }
        (new, old) = (count("new"), count("old"))
        isByShare = blocks.contains { $0.total != strokesPerBlock }
        let seen = Set(new.keys).union(old.keys)
        var (low, high) = (seen.min() ?? 0, seen.max() ?? strokesPerBlock)
        // A narrow axis would make a small difference look large.
        while high - low + 1 < min(Self.fewestNumbers, strokesPerBlock + 1) {
            if low > 0 { low -= 1 }
            if high - low + 1 < Self.fewestNumbers, high < strokesPerBlock { high += 1 }
        }
        numbers = low...high
    }

    /// Of the highest pile.
    var most: Int { max(1, new.values.max() ?? 0, old.values.max() ?? 0) }
}
