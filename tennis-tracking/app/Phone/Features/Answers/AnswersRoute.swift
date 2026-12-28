import TennisCore

/// What the answers page opens and needs the app for.
enum AnswersRoute: Hashable {
    /// The sessions with missed strokes to choose from.
    case sessions(MissedForehands.Group)
    case strokes(SessionStrokes, Movement?)
}

extension MissedForehands.Group {
    /// Straight to the strokes when they are all of one session. `nil` when none can be watched.
    var route: AnswersRoute? {
        guard let first = sessions.first else { return nil }
        return sessions.count == 1 ? .strokes(first, movement) : .sessions(self)
    }
}
