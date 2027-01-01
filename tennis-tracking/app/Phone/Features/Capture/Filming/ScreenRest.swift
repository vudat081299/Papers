import Foundation

/// When the screen goes dark by itself while filming: nobody touched it for a while, and nothing was asked of the player.
struct ScreenRest: Equatable, Sendable {
    /// The question of the Stop button is open.
    var isAsking = false
    /// `nil`: the film has just begun.
    private var since: Date?

    mutating func touch(at now: Date) { since = now }

    /// Asked every second. `seconds`: 0 for never.
    mutating func isDue(at now: Date, after seconds: Int, _ state: FilmingState) -> Bool {
        guard seconds > 0, !isAsking, state.mayRest(at: now) else {
            since = now
            return false
        }
        let since = since ?? now
        self.since = since
        return now.timeIntervalSince(since) >= Double(seconds)
    }
}
