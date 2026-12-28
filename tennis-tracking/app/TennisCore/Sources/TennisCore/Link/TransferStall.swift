import Foundation

/// Notices that nothing moves towards the iPhone any more. Only then is "send again" worth a button.
/// The system sends one file after the other, so a session that waits behind another one is not stuck.
public struct TransferStall: Sendable {
    /// A file holds one minute of samples and is normally over in seconds.
    public static let afterSeconds = 120.0

    private struct Step: Equatable, Sendable {
        var state: TransferQueue.State
        var sentFiles: Int
    }

    private var steps: [String: Step] = [:]
    private var movedAt = 0.0

    public init() {}

    /// `now`: Unix time. `true` when sessions wait and none of them has moved for a while.
    public mutating func check(_ items: [TransferQueue.Item], now: Double) -> Bool {
        var latest: [String: Step] = [:]
        for item in items where item.isOnItsWay { latest[item.id] = Step(state: item.state, sentFiles: item.sentFiles) }
        if latest != steps { restart(now: now) }
        steps = latest
        return !steps.isEmpty && now - movedAt >= Self.afterSeconds
    }

    /// The player sent something again.
    public mutating func restart(now: Double) { movedAt = now }
}
