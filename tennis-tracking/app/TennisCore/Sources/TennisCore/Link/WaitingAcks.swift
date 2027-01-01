import Foundation

/// iPhone side: acks the system has not delivered yet. Kept on disk, because a lost one leaves the Watch waiting.
public struct WaitingAcks: Equatable, Sendable {
    public private(set) var acks: [SyncAck] = []

    public init() {}

    /// The newest word about a session replaces the older ones.
    public mutating func add(_ ack: SyncAck) {
        acks.removeAll { $0.sessionID == ack.sessionID }
        acks.append(ack)
    }

    /// Those to hand to the system now.
    public func unsent(_ onTheirWay: [SyncAck]) -> [SyncAck] { acks.filter { !onTheirWay.contains($0) } }

    public mutating func delivered(_ ack: SyncAck) { acks.removeAll { $0 == ack } }

    /// The property list kept in the settings of the app.
    public init(stored: [Any]) { for case let item as [String: Any] in stored { SyncAck(dictionary: item).map { add($0) } } }
    public var stored: [[String: Any]] { acks.map(\.dictionary) }
}
