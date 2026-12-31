/// How often the Watch sends the wrist while somebody watches it on the iPhone. Rarer packets are seen later.
public enum LiveInterval: Double, CaseIterable, Sendable {
    case fifth = 0.2, second = 1, twoSeconds = 2, fiveSeconds = 5

    public static let standard = LiveInterval.second

    /// An older iPhone app does not say, and takes only the short packets of 0.2 s.
    init(told seconds: Double?) { self = seconds.map { LiveInterval(rawValue: $0) ?? .standard } ?? .fifth }

    public var seconds: Double { rawValue }
}
