import Foundation
import TennisCore

/// One end of the court in square metres.
enum HeatMap {
    struct Cell: Hashable, Sendable {
        /// Whole metres from the baseline (negative is behind it) and from the left doubles line.
        var x: Int
        var y: Int

        init(x: Int, y: Int) { self.x = x; self.y = y }
        init(containing point: Point2) { self.init(x: Int(point.x.rounded(.down)), y: Int(point.y.rounded(.down))) }

        var centre: Point2 { Point2(x: Double(x) + 0.5, y: Double(y) + 0.5) }
    }

    /// Turns a point of the far end around, so both ends land on the same half.
    static func fold(_ point: Point2) -> Point2 {
        point.x <= Court.length / 2 ? point : Point2(x: Court.length - point.x, y: Court.width - point.y)
    }
}
