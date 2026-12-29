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

    /// The curve again, with `shift` seconds after its middle in the middle. Empty where it did not reach.
    public static func centered(_ curve: [Int?], at shift: Double) -> [Int?] {
        curve.indices.map { value(of: curve, at: Double($0) + shift / TennisConfig.webCurveStepS).flatMap(whole) }
    }

    /// How fast the wrist turns just before the hit, °/s: the mean of four points, or the fastest of ten for a serve or smash.
    /// The peak of the curve is mostly the jolt of the ball. `nil` for a volley, an unnamed stroke, or without a snap.
    public static func turnIn(_ curve: [Int?]?, snapS: Double?, kind: StrokeKind) -> Double? {
        guard let curve, let snapS, [.forehand, .backhand, .overhead].contains(kind) else { return nil }
        let count = kind == .overhead ? TennisConfig.turnInServePoints : TennisConfig.turnInPoints
        let hit = (snapS - TennisConfig.webCurveFromS) / TennisConfig.webCurveStepS
        let values = (1...count).compactMap { value(of: curve, at: hit - Double($0)) }
        guard values.count == count else { return nil }
        return kind == .overhead ? values.max() : values.reduce(0, +) / Double(count)
    }

    /// Between two points of a curve; `place` counts points.
    private static func value(of curve: [Int?], at place: Double) -> Double? {
        // A time that is a point should not need its neighbour because of the last digit.
        let near = place.rounded()
        if abs(place - near) < 1e-6 { return curve.indices.contains(Int(near)) ? curve[Int(near)].map(Double.init) : nil }
        let index = Int(place.rounded(.down))
        guard index >= 0, index + 1 < curve.count, let a = curve[index], let b = curve[index + 1] else { return nil }
        return Double(a) + (place - Double(index)) * Double(b - a)
    }

    /// `nil` for what is no number at all.
    static func whole(_ value: Double) -> Int? { Int(exactly: value.rounded()) }
}
