import Foundation

/// How much y changes in one session when x goes up by one, without what goes with a third number.
struct SessionSlope {
    let value: Double
    /// How much the session knows about it.
    let weight: Double

    init(x: [Double], y: [Double], by: [Double]) {
        func centered(_ values: [Double]) -> [Double] {
            let mean = values.reduce(0, +) / Double(values.count)
            return values.map { $0 - mean }
        }
        func dot(_ a: [Double], _ b: [Double]) -> Double { zip(a, b).reduce(0) { $0 + $1.0 * $1.1 } }
        var (x, y) = (centered(x), centered(y))
        let by = centered(by)
        let size = dot(by, by)
        if size > 1e-9 {
            func without(_ values: [Double]) -> [Double] {
                let share = dot(by, values) / size
                return zip(values, by).map { $0 - share * $1 }
            }
            (x, y) = (without(x), without(y))
        }
        let spread = dot(x, x)
        (value, weight) = spread > 1e-9 ? (dot(x, y) / spread, spread) : (0, 0)
    }
}

/// What the sessions say together. Each session is one sample: how much they disagree says how sure the mean is.
struct PooledSlope: Equatable, Sendable {
    var d: Double?
    var se: Double?
    var low: Double?
    var high: Double?
    var p = 1.0
    var sessions = 0
    /// Sessions that point the same way.
    var same = 0

    init() {}

    init(_ slopes: [SessionSlope], level: Double) {
        let parts = slopes.filter { $0.weight > 0 }
        guard !parts.isEmpty else { return }
        let (count, sum) = (Double(parts.count), parts.reduce(0) { $0 + $1.weight })
        let mean = parts.reduce(0) { $0 + $1.weight * $1.value } / sum
        d = mean
        sessions = parts.count
        same = parts.filter { $0.value * mean > 0 }.count
        guard parts.count > 1 else { return }
        let spread = parts.reduce(0) { $0 + pow($1.weight * ($1.value - mean), 2) }
        let error = (spread * count / (count - 1)).squareRoot() / sum
        let freedom = sum * sum / parts.reduce(0) { $0 + $1.weight * $1.weight } - 1
        let reach = StudentT.quantile(twoSided: level, freedom: freedom) * error
        se = error
        (low, high) = (mean - reach, mean + reach)
        if error > 0 { p = StudentT.tail(abs(mean) / error, freedom: freedom) }
    }

    var grade: LostReport.Grade {
        if sessions < TennisConfig.askHintSessions { return .few }
        if p < TennisConfig.askClear, sessions >= TennisConfig.askClearSessions { return .clear }
        return p < TennisConfig.askHint ? .hint : .none
    }
}
