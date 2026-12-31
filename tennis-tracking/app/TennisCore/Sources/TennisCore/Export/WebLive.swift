/// The row of the table `live` (SPEC section 8): what the wrist does now, for a web page that is open.
public struct WebLive: Encodable, Equatable, Sendable {
    public enum State: String, Encodable, Sendable { case playing, over }

    public struct Curve: Encodable, Equatable, Sendable {
        /// Seconds from the first sample to the last point.
        public var toS: Double
        public var stepS: Double
        public var dps: [Int?]

        enum CodingKeys: String, CodingKey { case toS = "to_s", stepS = "step_s", dps }
    }

    public struct Stroke: Encodable, Equatable, Sendable {
        public var id: String
        public var tS: Double
        /// Unix time.
        public var at: Double
        /// `nil`: no name yet, or none to be had.
        public var kind: StrokeKind?
        public var confidence: Double?
        public var swingDPS: Int?
        /// Nothing about it changes any more.
        public var settled: Bool

        /// `t`, `firstT`: session time. `clockOffset`: Unix time minus session time.
        public init(id: Double, t: Double, firstT: Double, clockOffset: Double, kind: StrokeKind?, confidence: Double?, dps: Double?, settled: Bool) {
            self.id = String(Int((id * 1000).rounded()))
            tS = WebSession.rounded(t - firstT, 1000)
            at = WebSession.rounded(t + clockOffset, 1000)
            self.kind = kind
            self.confidence = confidence.map { WebSession.rounded($0, 1000) }
            swingDPS = dps.flatMap(SwingCurve.whole)
            self.settled = settled
        }

        enum CodingKeys: String, CodingKey { case id, tS = "t_s", at, kind, confidence, swingDPS = "swing_dps", settled }

        public func encode(to encoder: Encoder) throws {
            var box = encoder.container(keyedBy: CodingKeys.self)
            try box.encode(id, forKey: .id)
            try box.encode(tS, forKey: .tS)
            try box.encode(at, forKey: .at)
            try box.encode(kind, forKey: .kind)
            try box.encode(confidence, forKey: .confidence)
            try box.encode(swingDPS, forKey: .swingDPS)
            try box.encode(settled, forKey: .settled)
        }
    }

    public static let version = 1
    public static let maxStrokes = 12
    static let curveStepS = 0.04

    public var sessionID: String
    public var startedAt: String
    public var state: State
    public var measuresSwing: Bool
    public var bpm: Int?
    public var count: Int
    /// The page draws this much later, so that it always has something left to draw.
    public var everyS: Double
    public var curve: Curve
    public var strokes: [Stroke]

    /// `strokes`: in time order; only the last ones are kept. `count`: of the whole session.
    public init(info: SessionInfo, state: State, every: LiveInterval = .standard, feed: LiveFeed, count: Int, strokes: [Stroke]) {
        sessionID = info.sessionID
        startedAt = info.startedAt
        self.state = state
        measuresSwing = info.measuresSwing
        bpm = feed.bpm
        self.count = count
        everyS = every.seconds
        curve = Self.curve(feed.samples, firstT: feed.firstT ?? 0, seconds: Self.curveSeconds(every))
        self.strokes = strokes.suffix(Self.maxStrokes)
    }

    /// Rows replace each other, so each one has to reach back behind the packet before.
    static func curveSeconds(_ every: LiveInterval) -> Double { max(3, 2 * every.seconds) }

    /// The points lie on whole steps from the first sample on, so a point has the same speed in every row that carries it.
    static func curve(_ samples: [MotionSample], firstT: Double, seconds: Double) -> Curve {
        guard let last = samples.last else { return Curve(toS: 0, stepS: curveStepS, dps: []) }
        let end = Int(((last.t - firstT) / curveStepS + 1e-6).rounded(.down))
        let begin = max(0, end - Int((seconds / curveStepS).rounded()) + 1)
        guard begin <= end else { return Curve(toS: 0, stepS: curveStepS, dps: []) }
        let dps = (begin...end).map { speed(at: firstT + Double($0) * curveStepS, in: samples) }
        return Curve(toS: WebSession.rounded(Double(end) * curveStepS, 1000), stepS: curveStepS, dps: dps)
    }

    /// Linear between two samples; `nil` where samples are missing.
    private static func speed(at time: Double, in samples: [MotionSample]) -> Int? {
        let next = samples.partitioningIndex { $0.t >= time - 1e-6 }
        guard next < samples.count else { return nil }
        let after = samples[next]
        if after.t - time <= 1e-6 { return SwingCurve.whole(after.gyroDPS) }
        guard next > 0, after.t - samples[next - 1].t <= TennisConfig.gapSeconds else { return nil }
        let before = samples[next - 1]
        return SwingCurve.whole(before.gyroDPS + (time - before.t) / (after.t - before.t) * (after.gyroDPS - before.gyroDPS))
    }

    enum CodingKeys: String, CodingKey {
        case v, sessionID = "session_id", startedAt = "started_at", state, measuresSwing = "measures_swing", bpm, count, everyS = "every_s", curve, strokes
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(Self.version, forKey: .v)
        try box.encode(sessionID, forKey: .sessionID)
        try box.encode(startedAt, forKey: .startedAt)
        try box.encode(state, forKey: .state)
        try box.encode(measuresSwing, forKey: .measuresSwing)
        try box.encode(bpm, forKey: .bpm)
        try box.encode(count, forKey: .count)
        try box.encode(everyS, forKey: .everyS)
        try box.encode(curve, forKey: .curve)
        try box.encode(strokes, forKey: .strokes)
    }
}
