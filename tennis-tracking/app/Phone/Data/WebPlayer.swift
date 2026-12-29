import Foundation

/// Tells on the web whether two files come from the same player. Random, made on this phone, and tells nobody who it is; the
/// `player_id` of a session is not sent, because the player can type anything there on the Watch.
enum WebPlayer {
    private static let key = "webPlayerID"

    static func id(in store: UserDefaults = .standard) -> String {
        if let known = store.string(forKey: key) { return known }
        let id = UUID().uuidString.lowercased()
        store.set(id, forKey: key)
        return id
    }
}
