import Foundation

/// Wrist speed in °/s every `webCurveStepS` seconds, as far after a stroke as before it.
public enum SwingCurve {
    /// Linear between samples; before the first and after the last one, their value. `nil` without samples.
    public static func make(_ samples: [MotionSample], around center: Double) -> [Int?]? {
        guard !samples.isEmpty else { return nil }
        let from = TennisConfig.webCurveFromS
        let step = TennisConfig.webCurveStepS
        let count = Int((-2 * from / step).rounded()) + 1
        var result: [Int?] = []
        result.reserveCapacity(count)
        // First sample at or after the instant.
        var next = samples.partitioningIndex { $0.t >= center + from }
        for index in 0..<count {
            let time = center + from + Double(index) * step
            while next < samples.count, samples[next].t < time { next += 1 }
            let after = samples[min(next, samples.count - 1)]
            let before = samples[max(min(next, samples.count - 1) - 1, 0)]
            guard min(abs(after.t - time), abs(before.t - time)) <= TennisConfig.webCurveReachS else {
                result.append(nil)
                continue
            }
            if next == 0 || next == samples.count || after.t == time {
                result.append(Self.whole(after.gyroDPS))
            } else {
                let weight = (time - before.t) / (after.t - before.t)
                result.append(Self.whole(before.gyroDPS + weight * (after.gyroDPS - before.gyroDPS)))
            }
        }
        return result
    }

    /// The middle half of the curves at every point; empty at a point fewer than `swingMinStrokes` of them reach.
    /// `nil` with fewer curves than that: too few to call anything usual. Curves of another length are left out.
    public static func usual(_ curves: [[Int?]]) -> (low: [Double?], high: [Double?])? {
        guard let count = curves.first?.count else { return nil }
        let curves = curves.filter { $0.count == count }
        guard curves.count >= TennisConfig.swingMinStrokes else { return nil }
        let points = (0..<count).map { point in curves.compactMap { $0[point].map(Double.init) } }
        func quartile(_ share: Double) -> [Double?] {
            points.map { $0.count >= TennisConfig.swingMinStrokes ? Stats.quantile($0, share) : nil }
        }
        return (quartile(0.25), quartile(0.75))
    }

    /// `nil` for what is no number at all.
    static func whole(_ value: Double) -> Int? { Int(exactly: value.rounded()) }
}
