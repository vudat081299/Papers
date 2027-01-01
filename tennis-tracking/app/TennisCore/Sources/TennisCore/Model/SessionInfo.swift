import Foundation

public struct SessionInfo: Codable, Equatable, Sendable, Identifiable {
    public var schema: Int
    /// Lowercase UUID; also the folder name.
    public var sessionID: String
    public var playerID: String
    public var racketHand: Hand
    public var watchWrist: Hand
    /// ISO 8601, UTC. Use `startedDate` to read it as a date.
    public var startedAt: String
    public var watchModel: String?
    public var phoneModel: String?
    public var drill: String?

    public var id: String { sessionID }
    public var startedDate: Date? { Timestamp.date(startedAt) }

    public init(sessionID: String = SessionInfo.newID(), playerID: String, racketHand: Hand, watchWrist: Hand,
                startedAt: String = Timestamp.string(Date()), watchModel: String? = nil, phoneModel: String? = nil,
                drill: String? = nil) {
        self.schema = TennisConfig.schema
        self.sessionID = sessionID; self.playerID = playerID
        self.racketHand = racketHand; self.watchWrist = watchWrist
        self.startedAt = startedAt
        self.watchModel = watchModel; self.phoneModel = phoneModel; self.drill = drill
    }

    /// The Watch knows neither the player nor the hands. It counts swings as on the racket wrist until the iPhone fills them in.
    public static func begunOnWatch() -> SessionInfo { SessionInfo(playerID: "", racketHand: .right, watchWrist: .right) }

    /// With the player and the hands of `settings` when it was begun on the Watch.
    public func completed(from settings: SessionInfo) -> SessionInfo {
        guard playerID.isEmpty else { return self }
        var info = self
        info.playerID = settings.playerID; info.racketHand = settings.racketHand; info.watchWrist = settings.watchWrist
        return info
    }

    /// `false` when the Watch is on the other wrist: its rotation is then not the swing, so no swing speed is shown.
    public var measuresSwing: Bool { racketHand == watchWrist }

    public static func newID() -> String { UUID().uuidString.lowercased() }

    enum CodingKeys: String, CodingKey {
        case schema
        case sessionID = "session_id", playerID = "player_id", racketHand = "racket_hand", watchWrist = "watch_wrist"
        case startedAt = "started_at", watchModel = "watch_model", phoneModel = "phone_model", drill
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(schema, forKey: .schema)
        try box.encode(sessionID, forKey: .sessionID)
        try box.encode(playerID, forKey: .playerID)
        try box.encode(racketHand, forKey: .racketHand)
        try box.encode(watchWrist, forKey: .watchWrist)
        try box.encode(startedAt, forKey: .startedAt)
        try box.encode(watchModel, forKey: .watchModel)
        try box.encode(phoneModel, forKey: .phoneModel)
        try box.encode(drill, forKey: .drill)
    }
}

public enum Timestamp {
    public static func string(_ date: Date) -> String {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime]
        return formatter.string(from: date)
    }

    public static func date(_ text: String) -> Date? {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime]
        if let date = formatter.date(from: text) { return date }
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter.date(from: text)
    }
}
