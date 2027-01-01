import Foundation

/// How far the sessions on their way are, all together and by bytes, and how long the rest takes.
public struct TransferPace: Sendable {
    /// The speed is the one of this last stretch.
    static let window = 60.0
    /// Too short a stretch says nothing about the speed.
    static let minStretch = 10.0

    private struct Moment: Sendable { var time: Double; var bytes: Double }

    /// Sessions of this round, with the ones that arrived in it: without them the bar would jump back at each.
    private var round: Set<String> = []
    private var moments: [Moment] = []
    private var total = 0.0

    public init() {}

    /// `now`: Unix time.
    public mutating func take(_ items: [TransferQueue.Item], now: Double) {
        let onTheirWay = items.filter(\.isOnItsWay)
        guard !onTheirWay.isEmpty else { return self = TransferPace() }
        let before = (round, total, moments.last?.bytes ?? 0)
        round.formUnion(onTheirWay.map(\.id))
        let members = items.filter { round.contains($0.id) }
        round = Set(members.map(\.id))
        total = members.reduce(0) { $0 + Double($1.totalBytes) }
        let bytes = members.reduce(0) { $0 + $1.sentBytes }
        // Another round, or files that have to go again: the old speed would mislead.
        if before.0 != round || before.1 != total || bytes < before.2 { moments = [] }
        moments.append(Moment(time: now, bytes: bytes))
        while moments.count > 2, moments[1].time <= now - Self.window { moments.removeFirst() }
    }

    /// The link was away, which says nothing about the speed.
    public mutating func restart() { moments = Array(moments.suffix(1)) }

    public var share: Double { total > 0 ? min(1, (moments.last?.bytes ?? 0) / total) : 0 }

    /// `nil` while nobody can tell.
    public var secondsLeft: Double? {
        guard let first = moments.first, let last = moments.last, last.time - first.time >= Self.minStretch, last.bytes > first.bytes else { return nil }
        return (total - last.bytes) * (last.time - first.time) / (last.bytes - first.bytes)
    }
}
