/// `Peaks.find` for values that come in one after the other. At any moment it knows the peaks `Peaks.find` would find in the values so far.
struct LivePeaks: Sendable {
    typealias Peak = (t: Double, value: Double)

    /// May be changed on the way; it holds for the peaks that come afterwards.
    var minHeight: Double
    private let minSeparation: Double
    /// The peaks no later value can change.
    private(set) var settled: [Peak] = []
    /// Peaks that a later value may still push out, or that stand or fall with such a one.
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
            if !top.isEmpty, last.value >= minHeight { row.append((top[(top.count - 1) / 2], last.value)) }
            top.removeAll(keepingCapacity: true)
        }
        self.last = (t, value)
        // The next peak will be at `t` at the earliest, or on the rise that is still going on.
        settle(before: top.first ?? t)
    }

    private enum Fate { case stays, goes, open }

    /// `Peaks.apart` with peaks still to come, none of them before `next`: from the highest down, each one is decided as soon as
    /// neither a later peak nor an undecided higher one can reach it. A row that never ends must not hold back its highest peak.
    private mutating func settle(before next: Double) {
        guard let first = row.first, next - first.t >= minSeparation else { return }
        var fates = [Fate?](repeating: nil, count: row.count)
        for index in row.indices.sorted(by: { (row[$0].value, $0) > (row[$1].value, $1) }) {
            let higher = row.indices.filter { abs(row[$0].t - row[index].t) < minSeparation }.compactMap { fates[$0] }
            if higher.contains(.stays) {
                fates[index] = .goes
            } else {
                fates[index] = higher.contains(.open) || next - row[index].t < minSeparation ? .open : .stays
            }
        }
        // Whatever is settled lies before everything open: between two open neighbours nothing can be certain.
        settled += row.indices.filter { fates[$0] == .stays }.map { row[$0] }
        row = row.indices.filter { fates[$0] == .open }.map { row[$0] }
    }

    /// The ones not settled that would stay if nothing came any more.
    var remaining: [Peak] {
        Peaks.apart(t: row.map(\.t), values: row.map(\.value), minSeparation: minSeparation).map { row[$0] }
    }
}
