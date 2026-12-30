import TennisCore

/// The session this iPhone filmed last, as far as going on with it matters.
struct LastFilm: Equatable, Sendable {
    let info: SessionInfo
    /// Unix time of the last Stop; when there was none, of the end of the film.
    let endedAt: Double
    /// The next part has a number left.
    var hasRoomForParts = true
    var isWithoutWatch = false
    var isRemoved = false
    var id: String { info.sessionID }
}
