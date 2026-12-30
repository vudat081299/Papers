/// The player paused the camera and plays on, most likely having forgotten it. Both apps hear the swings and remind. Times are Unix time.
public struct PausedPlay: Equatable, Sendable {
    // Assumptions, not measured yet.
    /// The last strokes before the pause are heard after it.
    static let graceS = 10.0
    static let swings = 4
    static let withinS = 60.0
    /// Knocking balls about on purpose is fine, so the reminder does not nag.
    static let quietS = 120.0
    /// Every status repeats the swings of the ones before it.
    static let sameSwingS = 0.4

    private var pausedAt: Double?
    private var heard: [Double] = []
    private var remindedAt: Double?

    public init() {}

    /// Since the pause the player was told at least once.
    public var hasReminded: Bool { remindedAt != nil }

    /// Telling it again changes nothing.
    public mutating func pause(at time: Double) { pausedAt = pausedAt ?? time }

    public mutating func resume() { self = PausedPlay() }

    /// `true`: remind the player now.
    public mutating func add(_ swings: [Double], now: Double) -> Bool {
        guard let pausedAt else { return false }
        for swing in swings where swing > pausedAt + Self.graceS && !heard.contains(where: { abs($0 - swing) < Self.sameSwingS }) {
            heard.append(swing)
        }
        heard.removeAll { $0 <= now - Self.withinS }
        guard heard.count >= Self.swings, remindedAt.map({ now - $0 >= Self.quietS }) ?? true else { return false }
        remindedAt = now
        return true
    }
}
