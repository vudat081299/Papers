import Foundation
import TennisCore

/// What is usual for a player: the middle half of their own strokes.
struct UsualRange: Equatable, Sendable {
    enum Place: Equatable, Sendable { case below, inside, above }

    /// How to draw one value beside the range, in 0…1 of the width.
    struct Picture: Equatable, Sendable {
        let band: ClosedRange<Double>
        let dot: Double
    }

    let middle: ClosedRange<Double>
    /// Nearly all strokes, so that one wild value does not squeeze the band.
    private let nearlyAll: ClosedRange<Double>

    /// `nil` with too few strokes to call anything usual.
    init?(_ values: [Double]) {
        guard values.count >= TennisConfig.swingMinStrokes else { return nil }
        middle = Stats.quantile(values, 0.25)...Stats.quantile(values, 0.75)
        nearlyAll = Stats.quantile(values, 0.05)...Stats.quantile(values, 0.95)
    }

    func place(of value: Double) -> Place {
        if value < middle.lowerBound { return .below }
        return value > middle.upperBound ? .above : .inside
    }

    func picture(of value: Double) -> Picture {
        let low = min(nearlyAll.lowerBound, value)
        let high = max(nearlyAll.upperBound, value)
        // All strokes alike: the band and the dot lie on each other.
        guard high > low else { return Picture(band: 0...1, dot: 0.5) }
        func share(_ value: Double) -> Double { (value - low) / (high - low) }
        return Picture(band: share(middle.lowerBound)...share(middle.upperBound), dot: share(value))
    }
}
