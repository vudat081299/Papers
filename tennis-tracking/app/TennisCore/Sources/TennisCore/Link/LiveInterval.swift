/// How often the Watch sends the wrist while somebody watches it on the iPhone. Rarer packets are seen later.
public enum LiveInterval: Double, CaseIterable, Sendable {
    case fifth = 0.2, second = 1, twoSeconds = 2, fiveSeconds = 5

    /// Also for a message that does not say.
    public static let standard = LiveInterval.second

    public var seconds: Double { rawValue }
}
