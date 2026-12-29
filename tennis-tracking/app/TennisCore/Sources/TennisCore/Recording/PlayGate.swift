/// Decides while filming which frames are kept, by the rule of `PlayFinder`. A frame waits in memory until its verdict is there.
public struct PlayGate: Sendable {
    public enum Verdict: Equatable, Sendable { case keep, drop, wait }

    /// Older sounds and looks are forgotten; no frame waits that long.
    static let memory = 60.0

    private let start: Double
    private var hits: [Double] = []
    private var looks: [(t: Double, sees: Bool)] = []

    /// `start`: the time of the first frame.
    public init(from start: Double) { self.start = start }

    /// A sound that may be a ball, in time order.
    public mutating func hit(_ t: Double) {
        guard PlaySound.isNew(t, after: hits.last) else { return }
        hits.append(t)
        hits.removeAll { $0 < t - Self.memory }
    }

    /// Whether a person was in the picture at `t`.
    public mutating func look(_ t: Double, sees: Bool) {
        looks.append((t, sees))
        looks.removeAll { $0.t < t - Self.memory }
    }

    /// `heardUntil`: every sound and every look before this moment was told. Never runs backwards.
    /// Keep the frame yourself when there is no sound to listen to, and during a block of a trial.
    public func verdict(_ t: Double, heardUntil: Double) -> Verdict {
        if t < start + TennisConfig.playKeepFirst { return .keep }
        var isOpen = heardUntil <= t + TennisConfig.playBefore
        for hit in hits where t >= hit - TennisConfig.playBefore && t <= hit + TennisConfig.playAfter {
            switch PlaySound.hasPeople(at: hit, looks) {
            case true?: return .keep
            // Somebody may still be seen, or not be seen.
            case _ where heardUntil <= hit + TennisConfig.playPeopleReach: isOpen = true
            case nil: return .keep
            case false?: break
            }
        }
        return isOpen ? .wait : .drop
    }
}
