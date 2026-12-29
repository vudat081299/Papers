import TennisCore

/// The groups of one hand and one kind, worked out anew only when the strokes have changed. Thousands of them take a while, so never on the main actor.
actor GroupMemory {
    struct Kind: Hashable, Sendable {
        let hand: Hand
        let kind: StrokeKind
    }

    private var known: [Kind: (ways: [SwingWay], groups: StrokeGroups?)] = [:]

    /// `ways`: by date. `ends`: how many of them there are up to the end of each session.
    func groups(of kind: Kind, _ ways: [SwingWay], ends: [Int]) -> StrokeGroups? {
        if let known = known[kind], known.ways == ways { return known.groups }
        let groups = StrokeGroups(wrists: ways.map(\.wrist), ends: ends)
        known[kind] = (ways, groups)
        return groups
    }
}
