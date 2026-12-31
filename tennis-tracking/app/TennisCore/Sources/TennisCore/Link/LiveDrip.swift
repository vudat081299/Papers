/// iPhone side: cuts what came in one lump into parts of 0.2 s and keeps them until the picture gets there, so that it is fed
/// as evenly as by a Watch that sends five times a second. Which moment the picture has reached is not decided here.
public struct LiveDrip: Sendable {
    public static let partSeconds = 0.2

    private var parts: [[MotionSample]] = []

    public init() {}

    /// Cut by the time of the samples and not by their number, so that a hole keeps its length. In time order, each sample once.
    public mutating func add(_ samples: [MotionSample]) {
        guard var begin = samples.first?.t else { return }
        var part: [MotionSample] = []
        for sample in samples {
            let steps = ((sample.t - begin) / Self.partSeconds + 1e-6).rounded(.down)
            if steps >= 1 {
                parts.append(part)
                part = []
                begin += steps * Self.partSeconds
            }
            part.append(sample)
        }
        parts.append(part)
    }

    /// The oldest part, once `time` has reached its first sample.
    public mutating func next(reached time: Double) -> [MotionSample]? {
        guard let first = parts.first?.first, first.t <= time else { return nil }
        return parts.removeFirst()
    }
}
