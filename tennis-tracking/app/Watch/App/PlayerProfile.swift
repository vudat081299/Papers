import Foundation
import TennisCore

/// Who wears the Watch, for sessions started without the iPhone. Chosen on the iPhone, which leaves it here.
struct PlayerProfile: Equatable, Sendable {
    var playerID = "player-1"
    var racketHand = Hand.right

    /// Nobody has told this Watch who plays.
    var isUnknown: Bool { playerID == PlayerProfile().playerID }

    private static let playerKey = "player_id"
    private static let handKey = "racket_hand"

    static func load(from defaults: UserDefaults = .standard) -> PlayerProfile {
        var profile = PlayerProfile()
        if let id = defaults.string(forKey: playerKey), !id.isEmpty { profile.playerID = id }
        if let hand = defaults.string(forKey: handKey).flatMap(Hand.init(rawValue:)) { profile.racketHand = hand }
        return profile
    }

    func save(to defaults: UserDefaults = .standard) {
        defaults.set(playerID, forKey: Self.playerKey)
        defaults.set(racketHand.rawValue, forKey: Self.handKey)
    }
}
