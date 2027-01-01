import Foundation
import TennisCore

/// How far the picture of the court has moved between two stills, from the map that Vision finds between them.
struct CameraShift: Equatable, Sendable {
    enum Verdict: String, Sendable { case still, moved, unsure }

    // Assumed, not measured. One degree is 14 to 19 pixels at 0.5×, 25 to 28 at 1×.
    private static let stillPixels = 4.0
    private static let movedPixels = 8.0
    /// A phone that was only bumped sees the court at nearly the same size.
    private static let scales = 0.8...1.25

    /// The middle one of the distances by which points of the ground moved. `nil`: the two pictures could not be compared.
    let pixels: Double?

    static let unknown = CameraShift(pixels: nil)
    private init(pixels: Double?) { self.pixels = pixels }

    var verdict: Verdict {
        guard let pixels else { return .unsure }
        return pixels <= Self.stillPixels ? .still : pixels >= Self.movedPixels ? .moved : .unsure
    }

    /// `warp`: nine numbers row by row, in pixels counted from the lower left corner, as Vision does.
    init(warp: [Double], width: Double, height: Double) {
        guard warp.count == 9, warp.allSatisfy(\.isFinite), abs(warp[8]) > 1e-12 else { self = .unknown; return }
        func map(_ x: Double, _ y: Double) -> Point2? {
            // The same sign all over the picture, or a part of it would be seen from behind.
            let depth = (warp[6] * x + warp[7] * y + warp[8]) / warp[8]
            guard depth > 0.05 else { return nil }
            return Point2(x: (warp[0] * x + warp[1] * y + warp[2]) / warp[8] / depth, y: (warp[3] * x + warp[4] * y + warp[5]) / warp[8] / depth)
        }
        // The court fills the lower two thirds; above it are trees and clouds, which move by themselves.
        let ground = height * 2 / 3
        var distances: [Double] = []
        for column in 0..<8 {
            for row in 0..<5 {
                let from = Point2(x: (Double(column) + 0.5) / 8 * width, y: (Double(row) + 0.5) / 5 * ground)
                guard let to = map(from.x, from.y), (-width / 2...width * 1.5).contains(to.x), (-height / 2...height * 1.5).contains(to.y) else {
                    self = .unknown
                    return
                }
                distances.append(from.distance(to: to))
            }
        }
        guard let corner = map(0, 0), let right = map(width, 0), let up = map(0, ground) else { self = .unknown; return }
        // Negative when the picture is turned inside out.
        let area = ((right.x - corner.x) * (up.y - corner.y) - (right.y - corner.y) * (up.x - corner.x)) / (width * ground)
        guard area > 0, Self.scales.contains(area.squareRoot()) else { self = .unknown; return }
        self.init(pixels: Stats.median(distances))
    }
}
