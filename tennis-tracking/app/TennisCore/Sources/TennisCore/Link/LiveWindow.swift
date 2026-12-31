/// Watch side: how many live packets may be on their way at once. A slow link then costs old samples of the picture,
/// instead of a queue of packets that makes everything later.
public struct LiveWindow: Sendable {
    public static let maxUnanswered = 3
    public var every: LiveInterval

    private var sentAt: [Int: Double] = [:]
    private var next = 0

    public init(every: LiveInterval = .standard) { self.every = every }

    /// The system reports a packet that failed, but nothing promises that it always does.
    public var lostAfterSeconds: Double { max(5, 2 * every.seconds) }

    /// A ticket for one packet, to be given back when it was answered or failed; `nil` while enough are on their way. `now`: seconds of any steady clock.
    public mutating func open(now: Double) -> Int? {
        let lostAfter = lostAfterSeconds
        sentAt = sentAt.filter { now - $0.value < lostAfter }
        guard sentAt.count < Self.maxUnanswered else { return nil }
        next += 1
        sentAt[next] = now
        return next
    }

    public mutating func close(_ ticket: Int) { sentAt[ticket] = nil }
}
