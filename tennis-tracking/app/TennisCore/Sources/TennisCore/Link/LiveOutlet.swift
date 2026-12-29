/// Watch side: cuts the new samples into packets. When the iPhone is slow the oldest samples leave this way first, so the picture never lags;
/// the file of the recording has them all.
public struct LiveOutlet: Sendable {
    public static let backlogSeconds = 1.0

    private var waiting: [MotionSample] = []

    public init() {}

    public mutating func add(_ samples: [MotionSample]) {
        waiting += samples
        guard let newest = waiting.last else { return }
        waiting.removeFirst(waiting.partitioningIndex { $0.t >= newest.t - Self.backlogSeconds })
    }

    /// The samples of the next packet; `nil` when nothing waits. Ask only when the packet can go out now.
    public mutating func next() -> [MotionSample]? {
        guard !waiting.isEmpty else { return nil }
        let packet = Array(waiting.prefix(LivePacket.maxSamples))
        waiting.removeFirst(packet.count)
        return packet
    }
}
