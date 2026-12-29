/// Decides while filming which frames are kept, by the rule of `PlayFinder`. A frame waits in memory until its verdict is there.
public struct PlayGate: Sendable {
    public enum Verdict: Equatable, Sendable { case keep, drop, wait }

    /// Older sounds and looks are forgotten; no frame waits that long.
    static let memory = 60.0

    private let start: Double
    private var hits: [Double] = []
    private var looks: [(t: Double, sees: Bool)] = []
    private var strokes: [Double] = []

    /// `start`: the time of the first frame.
    public init(from start: Double) { self.start = start }

    /// A sound that may be a ball, in time order.
    public mutating func hit(_ t: Double) {
        guard PlaySound.isNew(t, after: hits.last) else { return }
        hits.append(t)
        hits.removeAll { $0 < t - Self.memory }
    }

    /// A swing of the Watch. In any order, and told more than once if need be.
    public mutating func stroke(_ t: Double) {
        strokes.append(t)
        let newest = strokes.max() ?? t
        strokes.removeAll { $0 < newest - Self.memory }
    }

    /// Whether a person was in the picture at `t`.
    public mutating func look(_ t: Double, sees: Bool) {
        looks.append((t, sees))
        looks.removeAll { $0.t < t - Self.memory }
    }

    /// `heardUntil`: every sound and every look before this moment was told; `strokesUntil`: every stroke. Left out, there is no Watch to wait for.
    /// Keep the frame yourself when there is no sound to listen to, and during a block of a trial.
    public func verdict(_ t: Double, heardUntil: Double, strokesUntil: Double = .infinity) -> Verdict {
        if t < start + TennisConfig.playKeepFirst { return .keep }
        if strokes.contains(where: { reaches(t, from: $0) }) { return .keep }
        var isOpen = min(heardUntil, strokesUntil) <= t + TennisConfig.playBefore
        for hit in hits where reaches(t, from: hit) {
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

    private func reaches(_ t: Double, from mark: Double) -> Bool { t >= mark - TennisConfig.playBefore && t <= mark + TennisConfig.playAfter }
}
