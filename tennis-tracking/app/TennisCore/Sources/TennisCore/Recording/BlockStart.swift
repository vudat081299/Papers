/// When the block on screen began, in session time, so that its swings can be counted.
public struct BlockStart: Equatable, Sendable {
    private enum Seen: Equatable, Sendable {
        case nothing
        case waiting(id: String, at: Double)
        /// `since` is `nil` when the block began while nobody told the Watch.
        case running(id: String, since: Double?)
    }

    /// The iPhone speaks every three seconds. After a longer silence the block may have begun long before the Watch hears of it.
    static let reach = 10.0

    private var seen = Seen.nothing

    public init() {}

    /// Call with every word about the block, also when nothing changed.
    public mutating func follow(_ block: BlockCue?, at now: Double) {
        guard let block else {
            seen = .nothing
            return
        }
        guard block.isRunning else {
            seen = .waiting(id: block.id, at: now)
            return
        }
        switch seen {
        case .running(block.id, _): break
        case .waiting(block.id, let time) where now - time <= Self.reach: seen = .running(id: block.id, since: now)
        default: seen = .running(id: block.id, since: nil)
        }
    }

    /// Swings of the running block, `nil` when its start is not known.
    public func count(of swings: [Double]) -> Int? {
        guard case .running(_, let since?) = seen else { return nil }
        return swings.count - swings.partitioningIndex { $0 >= since }
    }
}
