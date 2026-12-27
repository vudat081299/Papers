import Foundation
import TennisCore

/// Strokes counted per square metre of one court end.
struct HeatMap: Equatable, Sendable {
    struct Cell: Hashable, Sendable {
        /// Whole metres from the baseline (negative is behind it) and from the left doubles line.
        var x: Int
        var y: Int

        init(x: Int, y: Int) { self.x = x; self.y = y }
        init(containing point: Point2) { self.init(x: Int(point.x.rounded(.down)), y: Int(point.y.rounded(.down))) }
    }

    static let xRange = -6..<12
    static let yRange = -3..<14

    var counts: [Cell: Int] = [:]
    var withoutPlace = 0
    var largest: Int { counts.values.max() ?? 0 }

    init(_ items: [StrokeItem]) {
        for item in items {
            guard let place = item.place else { withoutPlace += 1; continue }
            counts[Cell(containing: place), default: 0] += 1
        }
    }

    /// Turns a point of the far end around, so both ends land on the same half.
    static func fold(_ point: Point2) -> Point2 {
        point.x <= Court.length / 2 ? point : Point2(x: Court.length - point.x, y: Court.width - point.y)
    }
}
