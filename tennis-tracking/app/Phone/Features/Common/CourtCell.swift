import Foundation
import TennisCore

/// One square metre of the court.
struct CourtCell: Hashable, Sendable {
    /// Whole metres from the baseline (negative is behind it) and from the left doubles line.
    var x: Int
    var y: Int

    init(x: Int, y: Int) { self.x = x; self.y = y }
    init(containing point: Point2) { self.init(x: Int(point.x.rounded(.down)), y: Int(point.y.rounded(.down))) }
}
