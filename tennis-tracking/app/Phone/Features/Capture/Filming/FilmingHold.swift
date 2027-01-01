import TennisCore

/// How long a session was filmed, and how long the player paused in between. Times are on the clock of the film.
struct FilmingHold: Equatable, Sendable {
    private let from: Double
    /// Seconds of the breaks that are over, also of one between a Stop and going on.
    private var breaks: Double
    private(set) var pausedAt: Double?

    /// `film`: as it is noted when filming begins or goes on.
    init(_ film: FilmRecord) { (from, breaks) = (film.fromT, film.pausedS ?? 0) }

    mutating func pause(at time: Double) { pausedAt = pausedAt ?? time }

    mutating func resume(at time: Double) {
        guard let pausedAt else { return }
        breaks += max(0, time - pausedAt)
        self.pausedAt = nil
    }

    func filmed(at now: Double) -> Double { max(0, (pausedAt ?? now) - from - breaks) }

    /// What the film would say of itself if Stop were pressed at `now`: a break at the end does not belong to it.
    func end(at now: Double) -> (toT: Double, pausedS: Double) { (pausedAt ?? now, breaks) }
}
