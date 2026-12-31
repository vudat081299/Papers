/// Watch side: cuts the new samples into packets. When the iPhone is slow the oldest samples leave this way first, so the picture never lags;
/// the file of the recording has them all.
public struct LiveOutlet: Sendable {
    /// May change while samples wait.
    public var every: LiveInterval

    private var waiting: [MotionSample] = []
    /// Samples come here in lumps of up to 0.2 s, so a packet may be this much shorter than the interval.
    private static let slack = 0.1
    /// An older iPhone app knows only the short packets and throws longer ones away.
    private static let maxShortSamples = 100

    public init(every: LiveInterval = .standard) { self.every = every }

    /// Two packets' worth, so that sending rarely loses nothing.
    public var backlogSeconds: Double { max(2, 2 * every.seconds) }

    public mutating func add(_ samples: [MotionSample]) {
        waiting += samples
        guard let newest = waiting.last else { return }
        waiting.removeFirst(waiting.partitioningIndex { $0.t >= newest.t - backlogSeconds })
    }

    /// The samples of the next packet; `nil` while there are not enough for one. Ask only when the packet can go out now.
    public mutating func next() -> [MotionSample]? {
        guard let oldest = waiting.first, let newest = waiting.last,
              every == .fifth || newest.t - oldest.t >= every.seconds - Self.slack else { return nil }
        let packet = Array(waiting.prefix(every == .fifth ? Self.maxShortSamples : LivePacket.maxSamples))
        waiting.removeFirst(packet.count)
        return packet
    }
}
