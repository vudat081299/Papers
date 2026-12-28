/// What the Watch can say of a session while it runs and right after it: how long, how many swings, where the marks are.
public struct PlaySummary: Equatable, Sendable {
    public let seconds: Double
    /// `nil` when there is no true number for the whole session: the Watch is on the wrist without the racket,
    /// or the swings before a break are not known.
    public let swings: Int?
    public let marks: Int
    /// Without a number of swings every minute looks the same.
    public let series: MinuteSeries

    /// `marks` in session time.
    public init(progress: RecordingProgress, marks: [Double], measuresSwing: Bool) {
        self.marks = marks.count
        let knowsSwings = measuresSwing && progress.knowsAllSwings
        swings = knowsSwings ? progress.swings.count : nil
        guard let first = progress.firstT, let last = progress.lastT else {
            (seconds, series) = (0, .empty)
            return
        }
        func minute(_ t: Double) -> Double { (t - first) / 60 }
        seconds = last - first
        series = MinuteSeries(minutes: minute(last), strokes: knowsSwings ? progress.swings.map { (minute($0), false) } : [], marks: marks.map(minute))
    }
}
