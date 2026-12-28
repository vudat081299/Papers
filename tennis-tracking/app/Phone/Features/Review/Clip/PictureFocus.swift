import CoreGraphics
import TennisCore

/// The part of the picture that is worth coming closer to, in 0…1 units from its top left corner.
struct PictureFocus: Equatable, Sendable {
    let box: CGRect

    /// Of the picture. Around something wider, coming closer would cut it off.
    private static let widest = 0.6
    /// Metres to the sides of the player and above the ground, so that the swing and the ball before it stay in the picture.
    private static let beside = 3.5
    private static let above = 3.5

    /// The player and the ground around them. `places`: where they stood while they hit. `nil` when that is not known well enough.
    static func player(at places: [Point2], seenBy calibration: CalibrationRecord) -> PictureFocus? {
        guard let view = CourtView(calibration), let feet = view.box(around: places), feet.midX > 0, feet.midX < 1, feet.midY > 0, feet.midY < 1,
              let metre = view.metre(at: places[places.count / 2]) else { return nil }
        let box = CGRect(x: feet.minX - beside * metre.width, y: feet.minY - above * metre.height,
                         width: feet.width + 2 * beside * metre.width, height: feet.height + (above + 1) * metre.height)
        return box.width <= widest ? PictureFocus(box: box) : nil
    }

    /// The back of the court on the other side of the net, where most doubtful balls land.
    static func landing(isPlayerFar: Bool, seenBy calibration: CalibrationRecord) -> PictureFocus? {
        let serviceLine = Court.length / 2 - 5.485
        let depth = isPlayerFar ? [-1, serviceLine] : [Court.length - serviceLine, Court.length + 1]
        let corners = depth.flatMap { x in [Point2(x: x, y: 0), Point2(x: x, y: Court.width)] }
        guard let box = CourtView(calibration)?.box(around: corners)?.intersection(CGRect(x: 0, y: 0, width: 1, height: 1)), !box.isEmpty, box.width <= widest else { return nil }
        return PictureFocus(box: box)
    }
}

/// Where the ground is in the picture.
private struct CourtView {
    let homography: Homography
    let width: Double
    let height: Double

    init?(_ calibration: CalibrationRecord) {
        guard let homography = Homography(m: calibration.homography), calibration.imageWidth > 0, calibration.imageHeight > 0 else { return nil }
        self.homography = homography
        width = calibration.imageWidth
        height = calibration.imageHeight
    }

    /// `nil` when one of the points is behind the camera.
    func box(around points: [Point2]) -> CGRect? {
        guard !points.isEmpty, points.allSatisfy(homography.isInFront(court:)) else { return nil }
        let places = points.map(homography.toImage)
        let (xs, ys) = (places.map { $0.x / width }, places.map { $0.y / height })
        guard let left = xs.min(), let right = xs.max(), let top = ys.min(), let bottom = ys.max() else { return nil }
        return CGRect(x: left, y: top, width: right - left, height: bottom - top)
    }

    /// One metre there, as a share of the width and of the height. The direction that looks longest is the one the camera sees unshortened.
    func metre(at place: Point2) -> CGSize? {
        let neighbours = [Point2(x: place.x + 1, y: place.y), Point2(x: place.x, y: place.y + 1)]
        guard ([place] + neighbours).allSatisfy(homography.isInFront(court:)) else { return nil }
        let here = homography.toImage(place)
        let pixels = neighbours.map { homography.toImage($0).distance(to: here) }.max() ?? 0
        return CGSize(width: pixels / width, height: pixels / height)
    }
}
