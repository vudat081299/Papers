import Foundation
import TennisCore

/// Where the court lines should appear when the phone stands in the recommended place:
/// behind a corner, 6 m from the baseline, 2 m high, turned towards the middle.
enum CourtGuide {
    enum Corner: String, CaseIterable, Sendable { case left, right }

    /// Four doubles corners of that view in 0…1 image units, from a pinhole camera with a 68° horizontal angle.
    private static let leftCorner: [(court: Point2, image: Point2)] = [
        (Point2(x: 0, y: 0), Point2(x: 0.2345, y: 0.8593)),
        (Point2(x: 0, y: Court.width), Point2(x: 1.1403, y: 0.6783)),
        (Point2(x: Court.length, y: 0), Point2(x: 0.2289, y: 0.4953)),
        (Point2(x: Court.length, y: Court.width), Point2(x: 0.5012, y: 0.4842)),
    ]

    /// Line ends in 0…1 image units. `zoom` below 1 is a wider lens.
    static func lines(corner: Corner, zoom: Double) -> [(Point2, Point2)] {
        let pairs = leftCorner.map { pair -> (court: Point2, image: Point2) in
            let image = Point2(x: 0.5 + (pair.image.x - 0.5) * zoom, y: 0.5 + (pair.image.y - 0.5) * zoom)
            guard corner == .right else { return (court: pair.court, image: image) }
            return (court: Point2(x: pair.court.x, y: Court.width - pair.court.y), image: Point2(x: 1 - image.x, y: image.y))
        }
        guard let map = Homography.fit(image: pairs.map(\.image), court: pairs.map(\.court)) else { return [] }
        return Court.lines.map { (map.toImage($0.0), map.toImage($0.1)) }
    }
}
