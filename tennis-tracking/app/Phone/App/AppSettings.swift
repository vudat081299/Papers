import Foundation
import Observation
import TennisCore

/// The player's own settings. Everything stays in this app.
@MainActor
@Observable
final class AppSettings {
    var racketHand: Hand {
        didSet {
            store.set(racketHand.rawValue, forKey: "racketHand")
            onRacketHand?()
        }
    }
    @ObservationIgnored var onRacketHand: (() -> Void)?
    var watchWrist: Hand { didSet { store.set(watchWrist.rawValue, forKey: "watchWrist") } }
    var introSeen: Bool { didSet { store.set(introSeen, forKey: "introSeen") } }
    /// Where the phone stood last, on the court. `nil` until the player has put it somewhere: then it follows the racket hand.
    var phoneSpot: Point2? { didSet { store.set(phoneSpot.map { [$0.x, $0.y] }, forKey: "phoneSpot") } }
    var wideLens: Bool { didSet { store.set(wideLens, forKey: "wideLens") } }
    /// How the next session is filmed.
    var capture: CaptureOptions { didSet { store.set(try? JSONEncoder().encode(capture), forKey: "capture") } }
    /// How often the Watch sends while the live screen is open.
    var liveInterval: LiveInterval { didSet { store.set(liveInterval.seconds, forKey: "liveInterval") } }
    /// The player was told once, on a finished session, how much shorter it would have been.
    var playHintSeen: Bool { didSet { store.set(playHintSeen, forKey: "playHintSeen") } }
    /// Never leaves this phone.
    var body: BodyRecord { didSet { store.set(try? JSONEncoder().encode(body), forKey: "body") } }
    var ownHeartMax: Int? { didSet { store.set(ownHeartMax, forKey: "ownHeartMax") } }
    /// Names this iPhone in the sessions it films; random, never a serial number.
    let deviceID: String
    /// Random, so shared sessions carry no name.
    let playerID: String

    @ObservationIgnored private let store: UserDefaults

    init(store: UserDefaults = .standard) {
        self.store = store
        racketHand = store.string(forKey: "racketHand").flatMap(Hand.init(rawValue:)) ?? .right
        watchWrist = store.string(forKey: "watchWrist").flatMap(Hand.init(rawValue:)) ?? .right
        introSeen = store.bool(forKey: "introSeen")
        Self.moveOldPlace(store)
        phoneSpot = (store.array(forKey: "phoneSpot") as? [Double]).flatMap { $0.count == 2 ? Point2(x: $0[0], y: $0[1]) : nil }
        // The wide lens sees the whole baseline from 6 m; at 1x only about 7 of 11 m.
        wideLens = store.object(forKey: "wideLens") as? Bool ?? true
        capture = Self.options(store)
        liveInterval = (store.object(forKey: "liveInterval") as? Double).flatMap(LiveInterval.init(rawValue:)) ?? .standard
        playHintSeen = store.bool(forKey: "playHintSeen")
        body = Self.body(store)
        ownHeartMax = store.object(forKey: "ownHeartMax") as? Int
        deviceID = store.string(forKey: "deviceID") ?? UUID().uuidString.lowercased()
        store.set(deviceID, forKey: "deviceID")
        if let known = store.string(forKey: "playerID") {
            playerID = known
        } else {
            playerID = "player-" + UUID().uuidString.lowercased().prefix(8)
            store.set(playerID, forKey: "playerID")
        }
    }

    /// Once there were four places to choose from, and 1× at the net.
    private static func moveOldPlace(_ store: UserDefaults) {
        let keys = (place: "cameraPlace", side: "guideCorner")
        let isAtNet = store.string(forKey: keys.place) == CameraPlace.net.rawValue
        let side = store.string(forKey: keys.side).flatMap(CourtGuide.Side.init)
        [keys.place, keys.side].forEach(store.removeObject)
        guard isAtNet || side != nil else { return }
        if isAtNet { store.set(false, forKey: "wideLens") }
        let hand = store.string(forKey: "racketHand").flatMap(Hand.init(rawValue:)) ?? .right
        let isWide = store.object(forKey: "wideLens") as? Bool ?? true
        let spot = CourtGuide.spot(isAtNet ? .net : .corner, side ?? .forehand(of: hand), isWide ? .ultraWide : .wide)
        store.set([spot.x, spot.y], forKey: "phoneSpot")
    }

    /// Once only the year of birth was kept, always typed.
    private static func body(_ store: UserDefaults) -> BodyRecord {
        if let data = store.data(forKey: "body"), let known = try? JSONDecoder().decode(BodyRecord.self, from: data) { return known }
        var body = BodyRecord()
        if let year = store.object(forKey: "birthYear") as? Int { body.type([.birthYear: year]) }
        return body
    }

    private static func options(_ store: UserDefaults) -> CaptureOptions {
        var options = store.data(forKey: "capture").flatMap { try? JSONDecoder().decode(CaptureOptions.self, from: $0) } ?? firstOptions(store)
        // One picture a second could be chosen once.
        (options.restFPS, options.emptyFPS) = (max(2, options.restFPS), max(2, options.emptyFPS))
        return options
    }

    /// Whoever left out the rests, with the switch there was before, wants to save now.
    private static func firstOptions(_ store: UserDefaults) -> CaptureOptions {
        var options = CaptureOptions()
        options.saves = store.bool(forKey: "keepsPlaysOnly")
        return options
    }

    var birthYear: Int? { body.numbers[.birthYear] }
    /// `nil` until there is one of the two.
    var heartMax: Int? { SessionHealth.hrMax(own: ownHeartMax, birthYear: birthYear, year: Self.thisYear) }
    /// Not the calendar of the phone: some count other years.
    static var thisYear: Int { Calendar(identifier: .gregorian).component(.year, from: Date()) }

    func newSession(id: String = SessionInfo.newID(), phoneModel: String?, drill: String = "") -> SessionInfo {
        let drill = drill.trimmingCharacters(in: .whitespacesAndNewlines)
        return SessionInfo(sessionID: id, playerID: playerID, racketHand: racketHand, watchWrist: watchWrist, phoneModel: phoneModel,
                           drill: drill.isEmpty ? nil : drill)
    }
}
