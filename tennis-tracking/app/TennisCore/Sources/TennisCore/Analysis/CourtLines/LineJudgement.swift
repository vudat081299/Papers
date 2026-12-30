import Foundation

/// How well a picture carries a drawing.
struct LineJudgement {
    /// Share of the visible lines that lie on a stripe, and the same for the player's own baseline.
    let fit, own: Double
    /// How far the drawing is from one that a real camera makes.
    let skew: Double
    /// Of the camera above the ground, metres.
    let height: Double

    private static let minFit = 0.80, minOwn = 0.5, maxSkew = 0.06, heights = 0.8...3.5

    /// `nil` when no line is in the picture.
    init?(_ picture: GrayPicture, _ drawing: CourtDrawing, focal: Double) {
        let points = PaintedLines.points(on: drawing, size: picture.size)
        guard !points.isEmpty else { return nil }
        let table = StripeTable(picture, points, reach: 1.5, step: 0.5).certainty
        let hits = points.indices.map { table.values[($0 * table.columns)..<(($0 + 1) * table.columns)].max() ?? 0 }
        let weights = PaintedLines.fairWeights(points)
        fit = zip(hits, weights).reduce(0) { $0 + $1.0 * $1.1 } / weights.reduce(0, +)
        let baseline = zip(points, hits).filter { $0.0.line == 0 }.map(\.1)
        own = baseline.isEmpty ? 0 : Stats.mean(baseline)
        let (camera, skew) = CourtCamera.behind(drawing, focal: focal, size: picture.size)
        self.skew = skew
        height = abs(camera.place.z)
    }

    /// Orders drawings of the same picture.
    var rank: Double { fit - 2 * max(0, skew - 0.05) }

    var isSure: Bool { fit >= Self.minFit && own >= Self.minOwn && skew <= Self.maxSkew && Self.heights.contains(height) }
}
