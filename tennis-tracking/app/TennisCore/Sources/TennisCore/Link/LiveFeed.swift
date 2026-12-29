/// A swing seen while it is played, by the rule of `StrokeDetector`. Not yet a stroke: the model has not been asked.
public struct LiveStroke: Equatable, Sendable, Identifiable {
    /// Session time on the Watch clock.
    public var t: Double
    public var peakDPS: Double
    /// `false`: a faster swing right after it can still take its place.
    public var isSettled: Bool

    public var id: Double { t }
}

/// iPhone side of `LivePacket`: the last seconds of the wrist and every swing so far. Lives in memory only.
public struct LiveFeed: Sendable {
    public static let keepSeconds = 10.0

    public private(set) var sessionID: String?
    public private(set) var clockOffset: Double?
    public private(set) var absent: MotionGroups = []
    /// The last ten seconds, in time order.
    public private(set) var samples: [MotionSample] = []
    /// In time order. Only the ones that are not settled may still change or go.
    public private(set) var strokes: [LiveStroke] = []
    public private(set) var received = 0
    /// Samples between the received ones that did not come this way. The files bring them.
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
                missed += Int(sample.seq - last.seq) - 1
            }
            received += 1
            samples.append(sample)
            peaks.add(t: sample.t, value: sample.gyroDPS)
        }
        findStrokes()
        if let last = samples.last { samples.removeFirst(samples.partitioningIndex { $0.t >= last.t - Self.keepSeconds }) }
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
        strokes.removeAll { !$0.isSettled }
        strokes += peaks.settled.dropFirst(strokes.count).map { stroke($0, isSettled: true) }
        strokes += peaks.remaining.map { stroke($0, isSettled: false) }
    }

    /// The highest speed around the peak, as `strokes.json` has it.
    private func stroke(_ peak: LivePeaks.Peak, isSettled: Bool) -> LiveStroke {
        let near = samples.lazy.filter { abs($0.t - peak.t) <= TennisConfig.swingHalfWindow }.map(\.gyroDPS).max()
        return LiveStroke(t: peak.t, peakDPS: max(near ?? 0, peak.value), isSettled: isSettled)
    }
}
