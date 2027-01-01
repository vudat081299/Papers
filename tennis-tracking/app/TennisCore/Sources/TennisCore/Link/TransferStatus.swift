import Foundation

/// Whether the iPhone can be talked to, as the system tells the Watch.
public enum PhoneReach: Equatable, Sendable {
    case connected, apart
    /// Restarted and not unlocked since: nothing gets through.
    case locked
    case appMissing
}

/// The one thing the sync page says about all sessions together.
public enum TransferStatus: Equatable, Sendable {
    /// What the last question to the iPhone ran into.
    public enum Trouble: Equatable, Sendable { case phoneFull, noAnswer }

    case sending(sessions: Int, share: Double, secondsLeft: Double?)
    case asking
    case received(sessions: Int)
    /// `share`: `nil` when nothing waits.
    case apart(share: Double?)
    case locked, appMissing, phoneFull, noAnswer, stuck

    /// `nil` when no session can be sent.
    public init?(_ items: [TransferQueue.Item], reach: PhoneReach, isAsking: Bool, trouble: Trouble?, isStuck: Bool, pace: TransferPace) {
        let waiting = items.filter(\.isOnItsWay), received = items.filter { $0.state == .acknowledged }.count
        guard !waiting.isEmpty || received > 0 else { return nil }
        if isAsking { self = .asking; return }
        if waiting.isEmpty, trouble == nil { self = .received(sessions: received); return }
        switch reach {
        case .appMissing: self = .appMissing
        case .locked: self = .locked
        case .apart: self = .apart(share: waiting.isEmpty ? nil : min(pace.share, TransferQueue.Item.maxShare))
        case .connected:
            switch trouble {
            case .phoneFull: self = .phoneFull
            case .noAnswer: self = .noAnswer
            case nil where isStuck: self = .stuck
            // Everything is there, and the iPhone is asked whether it is right.
            case nil where waiting.allSatisfy({ $0.state == .waitingForAck }): self = .asking
            case nil: self = .sending(sessions: waiting.count, share: min(pace.share, TransferQueue.Item.maxShare), secondsLeft: pace.secondsLeft)
            }
        }
    }

    /// While it works by itself there is nothing to press.
    public var canSync: Bool {
        switch self {
        case .sending, .asking: return false
        default: return true
        }
    }
}
