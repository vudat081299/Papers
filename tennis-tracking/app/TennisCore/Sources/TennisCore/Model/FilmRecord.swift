/// `film.json`: what the camera was asked to do. The times are on the video clock.
public struct FilmRecord: Codable, Equatable, Sendable {
    public enum Keeps: String, Codable, Sendable { case all, plays }

    public var device: DeviceInfo
    /// `plays`: what lies between the plays was left out while filming.
    public var keeps: Keeps
    /// When Start and Stop were pressed.
    public var fromT: Double
    public var toT: Double
    /// `true` when the player chose to film without a Watch.
    public var withoutWatch: Bool?

    public init(device: DeviceInfo, keeps: Keeps, fromT: Double, toT: Double, withoutWatch: Bool? = nil) {
        self.device = device; self.keeps = keeps; self.fromT = fromT; self.toT = toT; self.withoutWatch = withoutWatch
    }

    enum CodingKeys: String, CodingKey { case device, keeps, fromT = "from_t", toT = "to_t", withoutWatch = "without_watch" }
}
