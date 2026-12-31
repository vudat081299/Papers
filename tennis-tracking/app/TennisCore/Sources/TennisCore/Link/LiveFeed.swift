/// A swing seen while it is played, by the rule of `StrokeDetector`. Not yet a stroke: the model has not been asked.
public struct LiveStroke: Equatable, Sendable, Identifiable {
    /// Stays the same when a faster peak of the same swing takes the place of this one.
    public let id: Double
    /// Session time on the Watch clock.
    public var t: Double
    public var peakDPS: Double
    /// `false`: a faster swing right after it can still take its place.
    public var isSettled: Bool

    /// Ids for strokes at `times`. Whoever takes the place of an open one takes its id, too, so that a screen sees one stroke change
    /// and not one go and another come. A new stroke has its time for an id.
    public static func ids(for times: [Double], from open: [(id: Double, t: Double)]) -> [Double] {
        var open = open
        var ids = [Double?](repeating: nil, count: times.count)
        for (index, t) in times.enumerated() {
            if let same = open.firstIndex(where: { $0.t == t }) { ids[index] = open.remove(at: same).id }
        }
        for (index, t) in times.enumerated() where ids[index] == nil {
            guard let near = open.indices.min(by: { abs(open[$0].t - t) < abs(open[$1].t - t) }), abs(open[near].t - t) < TennisConfig.strokeMinDistance else { continue }
            ids[index] = open.remove(at: near).id
        }
        return zip(ids, times).map { $0 ?? $1 }
    }
}

/// iPhone side of `LivePacket`: the last seconds of the wrist and every swing so far. Lives in memory only.
public struct LiveFeed: Sendable {
    /// Enough for a stroke at the end of one packet of 5 s to be named with the next one, even when that one had to wait.
    public static let keepSeconds = 20.0
    /// Far longer than two samples are ever apart.
    private static let longGap = 1.0

    public private(set) var sessionID: String?
    public private(set) var clockOffset: Double?
    public private(set) var absent: MotionGroups = []
    /// Session time of the first sample that came.
    public private(set) var firstT: Double?
    /// The last `keepSeconds`, in time order.
    public private(set) var samples: [MotionSample] = []
    /// In time order. Only the ones that are not settled may still change or go.
    public private(set) var strokes: [LiveStroke] = []
    public private(set) var received = 0
    /// Samples between the received ones that did not come this way. The files bring them, unless the Watch was off for that time.
    public private(set) var missed = 0
    public private(set) var bpm: Int?
    /// Unix time of the newest packet.
    public private(set) var sentAt: Double?

    private var peaks = Self.noPeaks
    private static let noPeaks = LivePeaks(minHeight: TennisConfig.strokeThresholdDPS, minSeparation: TennisConfig.strokeMinDistance)

    public init() {}

    /// A packet of another session starts anew. Samples that are here already are left out.
    public mutating func receive(_ packet: LivePacket) {
        if packet.sessionID != sessionID { self = LiveFeed() }
        sessionID = packet.sessionID
        clockOffset = packet.clockOffset
        absent = packet.absent
        bpm = packet.bpm ?? bpm
        sentAt = max(packet.sentAt, sentAt ?? packet.sentAt)
        for sample in packet.samples where sample.t.isFinite {
            if let last = samples.last {
                guard sample.seq > last.seq, sample.t > last.t else { continue }
                missed += Self.steps(from: last, to: sample) - 1
            }
            received += 1
            firstT = firstT ?? sample.t
            samples.append(sample)
            peaks.add(t: sample.t, value: sample.gyroDPS)
        }
        findStrokes()
        if let last = samples.last { samples.removeFirst(samples.partitioningIndex { $0.t >= last.t - Self.keepSeconds }) }
    }

    /// A Watch that was restarted numbers on where it stopped, so after a long gap the time counts too.
    private static func steps(from last: MotionSample, to next: MotionSample) -> Int {
        let (steps, seconds) = (Int(next.seq - last.seq), next.t - last.t)
        return seconds > longGap ? max(steps, Int((seconds * TennisConfig.sampleRate).rounded())) : steps
    }

    /// The samples a model and a curve need for a swing, about a second on both sides. `nil` until it is settled, because by then
    /// everything after it that the model needs has arrived, and `nil` when it is more than `keepSeconds` ago.
    /// Samples that did not come leave a gap, and `MotionWindow` then gives no window.
    public func samples(around stroke: LiveStroke) -> [MotionSample]? {
        let reach = TennisConfig.windowBefore + 0.1
        guard stroke.isSettled, let first = samples.first, first.t <= stroke.t - TennisConfig.windowBefore else { return nil }
        return samples.filter { abs($0.t - stroke.t) <= reach }
    }

    private mutating func findStrokes() {
        let open = strokes.filter { !$0.isSettled }.map { (id: $0.id, t: $0.t) }
        strokes.removeAll { !$0.isSettled }
        let new = peaks.settled.dropFirst(strokes.count).map { (peak: $0, isSettled: true) } + peaks.remaining.map { (peak: $0, isSettled: false) }
        guard !new.isEmpty else { return }
        strokes += zip(new, LiveStroke.ids(for: new.map(\.peak.t), from: open)).map { stroke($0.peak, id: $1, isSettled: $0.isSettled) }
    }

    /// The highest speed around the peak, as `strokes.json` has it.
    private func stroke(_ peak: LivePeaks.Peak, id: Double, isSettled: Bool) -> LiveStroke {
        let near = samples.lazy.filter { abs($0.t - peak.t) <= TennisConfig.swingHalfWindow }.map(\.gyroDPS).max()
        return LiveStroke(id: id, t: peak.t, peakDPS: max(near ?? 0, peak.value), isSettled: isSettled)
    }
}
