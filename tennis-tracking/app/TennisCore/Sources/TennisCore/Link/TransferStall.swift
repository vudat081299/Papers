import Foundation

/// Notices that nothing moves towards the iPhone any more. Ask only while the iPhone is in reach.
/// The system sends one file after the other, so a session that waits behind another one is not stuck.
public struct TransferStall: Sendable {
    public enum Verdict: Equatable, Sendable {
        case moving
        /// Said once: hand the files over anew before bothering the player.
        case tryAgain
        case stuck
    }

    public static let afterSeconds = 120.0
    /// Not every system tells how far a file is, so a large one gets the time it needs on a slow link.
    static let slowestBytesPerSecond = 20_000.0

    private struct Step: Equatable, Sendable {
        var state: TransferQueue.State
        var sentBytes: Double
    }

    private var steps: [String: Step] = [:]
    private var movedAt = 0.0
    private var hasTriedAgain = false

    public init() {}

    /// `now`: Unix time.
    public mutating func check(_ items: [TransferQueue.Item], now: Double) -> Verdict {
        let onTheirWay = items.filter(\.isOnItsWay)
        let latest = Dictionary(onTheirWay.map { ($0.id, Step(state: $0.state, sentBytes: $0.sentBytes)) }, uniquingKeysWith: { $1 })
        if latest != steps {
            // Files that go again are no progress.
            if latest.contains(where: { steps[$0.key].map { $0.sentBytes } ?? -1 < $0.value.sentBytes }) { hasTriedAgain = false }
            movedAt = now
        }
        steps = latest
        let largest = onTheirWay.map(\.largestWaiting).max() ?? 0
        guard !steps.isEmpty, now - movedAt >= Self.afterSeconds + Double(largest) / Self.slowestBytesPerSecond else { return .moving }
        if hasTriedAgain { return .stuck }
        hasTriedAgain = true
        movedAt = now
        return .tryAgain
    }

    /// The iPhone was away, or nothing was meant to be sent.
    public mutating func restart(now: Double) { (movedAt, hasTriedAgain) = (now, false) }
}
