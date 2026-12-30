import Foundation

/// When the screen goes dark by itself while filming: nobody touched it for a while, and nothing on it waits for the player.
struct ScreenRest: Equatable, Sendable {
    /// The question of the Stop button is open.
    var isAsking = false
    private var since = Date.distantPast

    mutating func touch(at now: Date) { since = now }

    /// Asked every second. `seconds`: 0 for never.
    mutating func isDue(at now: Date, after seconds: Int, _ state: FilmingState) -> Bool {
        guard seconds > 0, !isAsking, case .filming(nil, nil) = state.scene(at: now) else {
            since = now
            return false
        }
        return now.timeIntervalSince(since) >= Double(seconds)
    }
}
