import CoreGraphics
import TennisCore

/// The part of the court a drawing shows, in metres, and where each point lands. The net is up, like in the video.
struct CourtFrame: Equatable, Sendable {
    /// Metres from the near baseline; negative is behind it.
    var depth: ClosedRange<Double>
    /// Metres from the left doubles line.
    var across: ClosedRange<Double>
    /// The player's half on the left instead of below, for wide and low places.
    var isOnItsSide = false

    static let whole = CourtFrame(depth: -3...(Court.length + 3), across: -3...(Court.width + 3))

    private var width: Double { across.upperBound - across.lowerBound }
    private var length: Double { depth.upperBound - depth.lowerBound }
    var ratio: CGFloat { isOnItsSide ? length / width : width / length }

    func metre(in size: CGSize) -> CGFloat { size.width / (isOnItsSide ? length : width) }

    func place(_ point: Point2, in size: CGSize) -> CGPoint {
        let metre = metre(in: size)
        if isOnItsSide { return CGPoint(x: (point.x - depth.lowerBound) * metre, y: (point.y - across.lowerBound) * metre) }
        return CGPoint(x: (point.y - across.lowerBound) * metre, y: (depth.upperBound - point.x) * metre)
    }

    /// The other way round.
    func point(at place: CGPoint, in size: CGSize) -> Point2 {
        let metre = metre(in: size)
        if isOnItsSide { return Point2(x: depth.lowerBound + place.x / metre, y: across.lowerBound + place.y / metre) }
        return Point2(x: depth.upperBound - place.y / metre, y: across.lowerBound + place.x / metre)
    }

    func rect(_ one: Point2, _ other: Point2, in size: CGSize) -> CGRect {
        let (a, b) = (place(one, in: size), place(other, in: size))
        return CGRect(x: min(a.x, b.x), y: min(a.y, b.y), width: abs(b.x - a.x), height: abs(b.y - a.y))
    }
}
