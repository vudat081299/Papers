/// Stretches of time about which everything was told.
struct Coverage: Equatable, Sendable {
    /// In time order, not touching each other.
    private var ranges: [ClosedRange<Double>] = []

    /// Told again and again, each time a little longer.
    mutating func add(_ range: ClosedRange<Double>) {
        guard let last = ranges.last, last.upperBound >= range.lowerBound else { return ranges.append(range) }
        ranges[ranges.count - 1] = min(last.lowerBound, range.lowerBound)...max(last.upperBound, range.upperBound)
    }

    mutating func forget(before time: Double) { ranges.removeAll { $0.upperBound < time } }

    func covers(_ range: ClosedRange<Double>) -> Bool { ranges.contains { $0.lowerBound <= range.lowerBound && range.upperBound <= $0.upperBound } }
}
