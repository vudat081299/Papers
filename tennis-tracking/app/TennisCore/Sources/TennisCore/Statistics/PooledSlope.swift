import Foundation

/// How much y changes in one session when x goes up by one, inside each group and without what goes with the columns of `by`.
struct SessionSlope {
    let value: Double
    /// How much the session knows about it.
    let weight: Double
    /// Strokes of the groups where x changes at all.
    let strokes: Int

    init(x: [Double], y: [Double], by: [[Double?]] = []) { self.init(x: x, y: y, by: by, groups: [Int](repeating: 0, count: x.count)) }

    /// What is missing in `by` counts as the mean of its group.
    init<Group: Hashable>(x: [Double], y: [Double], by: [[Double?]] = [], groups: [Group]) {
        var numbers: [Group: Int] = [:]
        let group = groups.map { name -> Int in
            if let known = numbers[name] { return known }
            numbers[name] = numbers.count
            return numbers.count - 1
        }
        func centered(_ values: [Double?]) -> [Double] {
            var (sums, counts) = ([Double](repeating: 0, count: numbers.count), [Double](repeating: 0, count: numbers.count))
            for (value, group) in zip(values, group) {
                guard let value else { continue }
                sums[group] += value
                counts[group] += 1
            }
            return zip(values, group).map { value, group in value.map { $0 - sums[group] / counts[group] } ?? 0 }
        }
        func dot(_ a: [Double], _ b: [Double]) -> Double { zip(a, b).reduce(0) { $0 + $1.0 * $1.1 } }

        var columns = by.map(centered) + [centered(x), centered(y)]
        let moving = Set(zip(columns[by.count], group).filter { abs($0.0) > 1e-9 }.map(\.1))
        for index in by.indices {
            let column = columns[index], size = dot(column, column)
            guard size > 1e-9 else { continue }
            for later in columns.indices.dropFirst(index + 1) {
                let share = dot(column, columns[later]) / size
                columns[later] = zip(columns[later], column).map { $0 - share * $1 }
            }
        }
        let (x, y) = (columns[by.count], columns[by.count + 1])
        let spread = dot(x, x)
        (value, weight, strokes) = spread > 1e-9 ? (dot(x, y) / spread, spread, group.filter(moving.contains).count) : (0, 0, 0)
    }
}

/// What the sessions say together. Each session is one sample: how much they disagree says how sure the mean is.
public struct PooledSlope: Equatable, Sendable {
    public internal(set) var d: Double?
    var se: Double?
    var low: Double?
    var high: Double?
    public internal(set) var p = 1.0
    public internal(set) var sessions = 0
    /// Sessions that point the same way.
    public internal(set) var same = 0
    /// Strokes that had something to be compared with.
    public internal(set) var strokes = 0

    /// Sessions that all say the same differ by rounding only, which is no measure of anything.
    static let noise = 1e-9

    /// A share cannot change by more than 1: a range that reaches beyond says nothing, so there is none.
    public var range: ClosedRange<Double>? {
        guard let low, let high, low >= -1, high <= 1 else { return nil }
        return low...high
    }

    init() {}

    init(_ slopes: [SessionSlope], level: Double = 0.05) {
        let parts = slopes.filter { $0.weight > 0 }
        guard !parts.isEmpty else { return }
        let (count, sum) = (Double(parts.count), parts.reduce(0) { $0 + $1.weight })
        let mean = parts.reduce(0) { $0 + $1.weight * $1.value } / sum
        d = mean
        sessions = parts.count
        strokes = parts.reduce(0) { $0 + $1.strokes }
        same = parts.filter { $0.value * mean > 0 }.count
        guard parts.count > 1 else { return }
        let spread = parts.reduce(0) { $0 + pow($1.weight * ($1.value - mean), 2) }
        let error = (spread * count / (count - 1)).squareRoot() / sum
        let freedom = sum * sum / parts.reduce(0) { $0 + $1.weight * $1.weight } - 1
        let reach = StudentT.quantile(twoSided: level, freedom: freedom) * error
        se = error
        (low, high) = (mean - reach, mean + reach)
        if error > Self.noise { p = StudentT.tail(abs(mean) / error, freedom: freedom) }
    }

    public var grade: LostReport.Grade {
        if sessions < TennisConfig.askHintSessions { return .few }
        if p < TennisConfig.askClear, sessions >= TennisConfig.askClearSessions { return .clear }
        return p < TennisConfig.askHint ? .hint : .none
    }
}
