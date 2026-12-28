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

    static func fold(_ point: Point2) -> Point2 { Court.fold(point) }
}
