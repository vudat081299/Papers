import Foundation

/// The upper and lower end of a chart around its values, with two to four round marks inside.
struct ChartScale: Equatable, Sendable {
    let domain: ClosedRange<Double>
    let marks: [Double]

    /// `limits`: numbers that cannot be passed, such as 0 and 100 for a percentage.
    init(_ values: [Double], limits: ClosedRange<Double> = 0...Double.greatestFiniteMagnitude) {
        let low: Double = values.min() ?? 0
        let high: Double = values.max() ?? 1
        // Equal values still need a height.
        let spread: Double = max(high - low, abs(high) * 0.1, 5)
        let bottom: Double = max(limits.lowerBound, low - spread * 0.15)
        let top: Double = min(limits.upperBound, high + spread * 0.25)
        domain = bottom...top
        marks = Self.marks(in: domain)
    }

    private static func marks(in domain: ClosedRange<Double>) -> [Double] {
        let height: Double = domain.upperBound - domain.lowerBound
        let unit: Double = pow(10, (log10(height)).rounded(.down) - 1)
        for factor in [1.0, 2, 5, 10, 20, 50] {
            // The numbers are written without decimals.
            let step: Double = max(1, unit * factor)
            let first: Double = (domain.lowerBound / step).rounded(.up) * step
            let marks = Array(stride(from: first, through: domain.upperBound, by: step))
            if marks.count <= 4 { return marks }
        }
        return []
    }
}
