import CoreGraphics
import TennisCore

/// Is what flew through the picture a ball over the court? The limits are guesses, not measured on a court. What counts too much only keeps pictures.
struct BallPath {
    private static let minConfidence: Float = 0.6
    /// Share of the width of the picture.
    private static let minWay = 0.04

    /// Where the court lies, with the air above it; `nil`: everywhere.
    private let court: CGRect?

    init(_ calibration: CalibrationRecord?) {
        court = calibration.flatMap { record in
            guard let map = Homography(m: record.homography) else { return nil }
            let corners = [0, Court.length].flatMap { x in [0, Court.width].map { Point2(x: x, y: $0) } }
            guard corners.allSatisfy(map.isInFront(court:)) else { return nil }
            let places = corners.map(map.toImage)
            let (left, right) = (places.map(\.x).min() ?? 0, places.map(\.x).max() ?? 0)
            let bottom = places.map(\.y).max() ?? 0
            return CGRect(x: left / record.imageWidth, y: 0, width: (right - left) / record.imageWidth, height: bottom / record.imageHeight)
        }
    }

    func isBall(_ points: [CGPoint], confidence: Float) -> Bool {
        guard confidence >= Self.minConfidence, let first = points.first, let last = points.last,
              hypot(last.x - first.x, last.y - first.y) >= Self.minWay else { return false }
        return court.map { court in points.filter(court.contains).count * 2 > points.count } ?? true
    }
}
