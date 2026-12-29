/// `Peaks.find` for values that come in one after the other. At any moment it knows the peaks `Peaks.find` would find in the values so far.
struct LivePeaks: Sendable {
    typealias Peak = (t: Double, value: Double)

    /// May be changed on the way; it holds for the peaks that come afterwards.
    var minHeight: Double
    private let minSeparation: Double
    /// The peaks no later value can change.
    private(set) var settled: [Peak] = []
    /// Peaks each too close to the one before it. Which of them stay is known only when the row is over.
    private var row: [Peak] = []
    private var last: Peak?
    /// Times of the equal values on top of a rise that has not come down yet.
    private var top: [Double] = []

    init(minHeight: Double, minSeparation: Double) {
        self.minHeight = minHeight
        self.minSeparation = minSeparation
    }

    var times: [Double] { (settled + remaining).map(\.t) }

    var lastTime: Double? { last?.t }

    /// Everything before this moment is settled.
    var settledUntil: Double? { [row.first?.t, top.first, last?.t].compactMap { $0 }.min() }

    /// A value that does not come after the last one is left out, as the writer of the recording does.
    mutating func add(t: Double, value: Double) {
        guard let last else {
            self.last = (t, value)
            return
        }
        guard t > last.t else { return }
        if value > last.value {
            top.removeAll(keepingCapacity: true)
            top.append(t)
        } else if value == last.value {
            if !top.isEmpty { top.append(t) }
        } else {
            if !top.isEmpty, last.value >= minHeight { append((top[(top.count - 1) / 2], last.value)) }
            top.removeAll(keepingCapacity: true)
        }
        self.last = (t, value)
        // The next peak will be at `t` at the earliest, or on the rise that is still going on.
        if let before = row.last, (top.first ?? t) - before.t >= minSeparation { settle() }
    }

    private mutating func append(_ peak: Peak) {
        if let before = row.last, peak.t - before.t >= minSeparation { settle() }
        row.append(peak)
    }

    private mutating func settle() {
        settled += remaining
        row.removeAll()
    }

    /// The ones not settled that would stay if nothing came any more.
    var remaining: [Peak] {
        Peaks.apart(t: row.map(\.t), values: row.map(\.value), minSeparation: minSeparation).map { row[$0] }
    }
}
