import CoreGraphics
import Foundation
import TennisCore

/// The picture on a larger black board, just small enough that every handle has its place, inside the picture or beside it.
struct PictureBoard: Equatable {
    let size: CGSize
    /// Points of the screen for one pixel of the picture.
    let scale: Double
    private let origin: CGPoint

    /// Black to pull a corner onto, as a share of the picture's width.
    private static let margin = 0.12

    init(size: CGSize, width: Double, height: Double, handles: [CalibrationPoint]) {
        let xs = handles.map(\.px) + [0, width], ys = handles.map(\.py) + [0, height]
        let margin = Self.margin * width
        let (left, right) = (xs.min()! - margin, xs.max()! + margin)
        let (top, bottom) = (ys.min()! - margin, ys.max()! + margin)
        scale = min(size.width / (right - left), size.height / (bottom - top))
        origin = CGPoint(x: size.width / 2 - (left + right) / 2 * scale, y: size.height / 2 - (top + bottom) / 2 * scale)
        self.size = size
    }

    func place(x: Double, y: Double) -> CGPoint { CGPoint(x: origin.x + x * scale, y: origin.y + y * scale) }

    /// Never off the board, where the handle could not be caught again.
    func pixel(at place: CGPoint) -> Point2 {
        let rim = 8.0
        let (x, y) = (min(max(rim, place.x), size.width - rim), min(max(rim, place.y), size.height - rim))
        return Point2(x: (x - origin.x) / scale, y: (y - origin.y) / scale)
    }

    func nearest(to place: CGPoint, of handles: [CalibrationPoint]) -> CalibrationPoint? {
        func distance(_ point: CalibrationPoint) -> Double {
            let spot = self.place(x: point.px, y: point.py)
            return hypot(spot.x - place.x, spot.y - place.y)
        }
        return handles.min { distance($0) < distance($1) }
    }
}
