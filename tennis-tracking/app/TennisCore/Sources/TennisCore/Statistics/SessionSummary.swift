import Foundation

public enum SessionSummary {
    public static func counts(_ rows: [ShotRow]) -> [StrokeKind: Int] {
        rows.reduce(into: [:]) { $0[$1.kind, default: 0] += 1 }
    }

    /// Pass the rows of one kind: a serve and a volley do not share a normal swing speed. `nil` below 30 strokes.
    public static func swing(_ rows: [ShotRow]) -> SwingSpread? {
        guard rows.count >= TennisConfig.swingMinStrokes else { return nil }
        let speeds = rows.map(\.swingDPS)
        return SwingSpread(n: speeds.count, median: Stats.median(speeds),
                           q1: Stats.quantile(speeds, 0.25), q3: Stats.quantile(speeds, 0.75))
    }

    /// The band of numbers that are not unusual, around the median of the earlier sessions; `nil` with too few of them.
    /// `history` holds the earlier sessions only. Every session in it, and the one judged, must have at least
    /// `TennisConfig.unusualMinStrokes` strokes behind its number; the functions below that take counts see to that.
    public static func usualRange(noise: Double, history: [Double]) -> (low: Double, high: Double)? {
        guard history.count >= TennisConfig.unusualMinHistory, noise.isFinite else { return nil }
        let center = Stats.median(history)
        let spread = TennisConfig.madScale * Stats.median(history.map { abs($0 - center) })
        let allowed = max(TennisConfig.unusualMADs * spread, TennisConfig.unusualNoise * noise)
        return (center - allowed, center + allowed)
    }

    public static func unusual(value: Double, noise: Double, history: [Double]) -> UnusualVerdict {
        verdict(value, usualRange(noise: noise, history: history))
    }

    private static func verdict(_ value: Double, _ range: (low: Double, high: Double)?) -> UnusualVerdict {
        guard let range else { return .notEnough }
        return value > range.high ? .high : value < range.low ? .low : .usual
    }

    /// Chance variation of a share: `n` strokes now, `earlier` strokes in all the earlier sessions together.
    public static func rateNoise(history: [Double], n: Int, earlier: Int) -> Double {
        guard !history.isEmpty, n > 0, earlier > 0 else { return .infinity }
        let p = min(max(Stats.median(history), 0.01), 0.99)
        return (p * (1 - p) * (1 / Double(n) + 1 / Double(earlier))).squareRoot()
    }

    /// Chance variation of a median swing speed.
    public static func swingNoise(_ spread: SwingSpread, earlier: Int) -> Double {
        guard spread.n > 0, earlier > 0 else { return .infinity }
        // 1.349 turns the middle half into a standard deviation; a median varies 1.2533 times as much as a mean.
        return 1.2533 * spread.iqr / 1.349 * (1 / Double(spread.n) + 1 / Double(earlier)).squareRoot()
    }

    /// Usual range of a share for a session of `n` strokes, cut to 0…1. Earlier sessions with too few strokes are skipped.
    public static func usualRateRange(n: Int, earlier: [(value: Double, n: Int)]) -> (low: Double, high: Double)? {
        guard n >= TennisConfig.unusualMinStrokes else { return nil }
        let history = earlier.filter { $0.n >= TennisConfig.unusualMinStrokes }
        let values = history.map(\.value)
        let noise = rateNoise(history: values, n: n, earlier: history.reduce(0) { $0 + $1.n })
        return usualRange(noise: noise, history: values).map { (max(0, $0.low), min(1, $0.high)) }
    }

    /// Usual range of the median swing speed of one kind of stroke, for a session as varied as `now`.
    public static func usualSwingRange(_ now: SwingSpread, earlier: [SwingSpread]) -> (low: Double, high: Double)? {
        guard now.n >= TennisConfig.unusualMinStrokes else { return nil }
        let history = earlier.filter { $0.n >= TennisConfig.unusualMinStrokes }
        return usualRange(noise: swingNoise(now, earlier: history.reduce(0) { $0 + $1.n }), history: history.map(\.median))
    }

    /// BQ6 for a share such as balls in: `value` out of `n` strokes.
    public static func unusualRate(_ now: (value: Double, n: Int), earlier: [(value: Double, n: Int)]) -> UnusualVerdict {
        verdict(now.value, usualRateRange(n: now.n, earlier: earlier))
    }

    /// BQ6 for the median swing speed of one kind of stroke.
    public static func unusualSwing(_ now: SwingSpread, earlier: [SwingSpread]) -> UnusualVerdict {
        verdict(now.median, usualSwingRange(now, earlier: earlier))
    }
}
