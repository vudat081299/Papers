import Foundation
import Observation
import TennisCore

/// The player's own settings. Everything stays in this app.
@MainActor
@Observable
final class AppSettings {
    var racketHand: Hand { didSet { store.set(racketHand.rawValue, forKey: "racketHand") } }
    var watchWrist: Hand { didSet { store.set(watchWrist.rawValue, forKey: "watchWrist") } }
    var introSeen: Bool { didSet { store.set(introSeen, forKey: "introSeen") } }
    var guideCorner: String { didSet { store.set(guideCorner, forKey: "guideCorner") } }
    var wideLens: Bool { didSet { store.set(wideLens, forKey: "wideLens") } }
    var lastDrill: String { didSet { store.set(lastDrill, forKey: "lastDrill") } }
    /// Random, so shared sessions carry no name.
    let playerID: String

    @ObservationIgnored private let store: UserDefaults

    init(store: UserDefaults = .standard) {
        self.store = store
        racketHand = store.string(forKey: "racketHand").flatMap(Hand.init(rawValue:)) ?? .right
        watchWrist = store.string(forKey: "watchWrist").flatMap(Hand.init(rawValue:)) ?? .right
        introSeen = store.bool(forKey: "introSeen")
        guideCorner = store.string(forKey: "guideCorner") ?? (store.string(forKey: "racketHand") == Hand.left.rawValue ? "left" : "right")
        // The wide lens sees the whole baseline from 6 m; at 1x only about 7 of 11 m.
        wideLens = store.object(forKey: "wideLens") as? Bool ?? true
        lastDrill = store.string(forKey: "lastDrill") ?? ""
        if let known = store.string(forKey: "playerID") {
            playerID = known
        } else {
            playerID = "player-" + UUID().uuidString.lowercased().prefix(8)
            store.set(playerID, forKey: "playerID")
        }
    }

    func newSession(id: String = SessionInfo.newID(), phoneModel: String?) -> SessionInfo {
        let drill = lastDrill.trimmingCharacters(in: .whitespacesAndNewlines)
        return SessionInfo(sessionID: id, playerID: playerID, racketHand: racketHand, watchWrist: watchWrist, phoneModel: phoneModel,
                           drill: drill.isEmpty ? nil : drill)
    }
}
