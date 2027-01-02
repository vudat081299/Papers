import Foundation

/// A session as a ring of ticks, one for each minute; two minutes share a tick once the session is longer than the ring.
public struct MinuteSeries: Equatable, Sendable {
    public struct Tick: Equatable, Sendable {
        public var strokes: Int
        /// Of these, the misses that are recorded.
        public var missed: Int

        public init(strokes: Int, missed: Int = 0) { (self.strokes, self.missed) = (strokes, missed) }
    }

    /// An hour goes once around, like the hand of a clock.
    public static let capacity = 60

    /// At most `capacity`, up to the end of the session; quiet minutes are in it with zero.
    public let ticks: [Tick]
    public let minutesPerTick: Int
    /// The ticks that hold a Mark, sorted, each once.
    public let marks: [Int]

    /// Before the first minute of a session.
    public static let empty = MinuteSeries()

    private init() { (ticks, minutesPerTick, marks) = ([], 1, []) }

    private init(ticks: [Tick], minutesPerTick: Int, marks: [Int]) { (self.ticks, self.minutesPerTick, self.marks) = (ticks, minutesPerTick, marks) }

    /// Two ticks in one, for a ring of half the `capacity`.
    public var paired: MinuteSeries {
        let pairs = stride(from: 0, to: ticks.count, by: 2).map { start in
            let pair = ticks[start..<min(start + 2, ticks.count)]
            return Tick(strokes: pair.reduce(0) { $0 + $1.strokes }, missed: pair.reduce(0) { $0 + $1.missed })
        }
        return MinuteSeries(ticks: pairs, minutesPerTick: minutesPerTick * 2, marks: Set(marks.map { $0 / 2 }).sorted())
    }

    /// Minutes count from the start of the session. What lies outside of it counts for its first or last tick.
    public init(minutes length: Double, strokes: [(minute: Double, isMiss: Bool)], marks: [Double] = []) {
        let whole = max(1, Int(max(length, 0).rounded(.up)))
        let step = (whole + Self.capacity - 1) / Self.capacity
        let count = (whole + step - 1) / step
        func tick(_ minute: Double) -> Int { min(count - 1, max(0, Int(minute / Double(step)))) }
        var ticks = [Tick](repeating: Tick(strokes: 0), count: count)
        for stroke in strokes where stroke.minute.isFinite {
            ticks[tick(stroke.minute)].strokes += 1
            if stroke.isMiss { ticks[tick(stroke.minute)].missed += 1 }
        }
        self.ticks = ticks
        minutesPerTick = step
        self.marks = Set(marks.filter(\.isFinite).map(tick)).sorted()
    }

    public var busiest: Int { ticks.map(\.strokes).max() ?? 0 }
}
