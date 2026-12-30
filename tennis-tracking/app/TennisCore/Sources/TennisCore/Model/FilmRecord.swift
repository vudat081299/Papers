/// `film.json`: what the camera was asked to do. The times are on the video clock.
public struct FilmRecord: Codable, Equatable, Sendable {
    public enum Keeps: String, Codable, Sendable { case all, plays, thinned }

    public var device: DeviceInfo
    /// `plays`: what lies between the plays was left out. `thinned`: every second is there, but rests or an empty court may have few pictures.
    public var keeps: Keeps
    /// When Start and Stop were pressed.
    public var fromT: Double
    public var toT: Double
    /// `true` when the player chose to film without a Watch.
    public var withoutWatch: Bool?
    /// Seconds between the first Start and the last Stop in which the player had paused or stopped the camera.
    public var pausedS: Double?
    /// As they were at the first Start; `nil` in a film from before there were any.
    public var options: CaptureOptions?

    public init(device: DeviceInfo, keeps: Keeps, fromT: Double, toT: Double, withoutWatch: Bool? = nil, pausedS: Double? = nil,
                options: CaptureOptions? = nil) {
        self.device = device; self.keeps = keeps; self.fromT = fromT; self.toT = toT; self.withoutWatch = withoutWatch
        self.pausedS = pausedS; self.options = options
    }

    enum CodingKeys: String, CodingKey {
        case device, keeps, fromT = "from_t", toT = "to_t", withoutWatch = "without_watch", pausedS = "paused_s", options
    }
}
