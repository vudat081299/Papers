/// Something a device measures. A channel that is not listed is one the device cannot measure, which is not the same as lost data.
public struct DeviceChannel: Codable, Equatable, Sendable {
    public enum Name: String, Sendable, CaseIterable {
        /// Without gravity, g.
        case acceleration
        /// °/s.
        case rotation
        /// g.
        case gravity
        case attitude
        case heartRate = "heart_rate"
        case energy, distance, video, audio
    }

    /// A `Name`, or one that a later version of the app knows.
    public var name: String
    public var unit: String
    /// `nil` when it is not known or not steady.
    public var rateHz: Double?
    /// The highest value it can measure, `nil` when it is not known.
    public var limit: Double?

    public init(_ name: Name, unit: String, rateHz: Double? = nil, limit: Double? = nil) {
        self.name = name.rawValue; self.unit = unit; self.rateHz = rateHz; self.limit = limit
    }

    public static let heartRate = DeviceChannel(.heartRate, unit: "bpm")
    public static let energy = DeviceChannel(.energy, unit: "kcal")
    public static let distance = DeviceChannel(.distance, unit: "m")

    enum CodingKeys: String, CodingKey { case name, unit, rateHz = "rate_hz", limit }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(name, forKey: .name)
        try box.encode(unit, forKey: .unit)
        try box.encode(rateHz, forKey: .rateHz)
        try box.encode(limit, forKey: .limit)
    }
}

/// What recorded one stream of a session. Stored once beside the stream, never with every sample.
public struct DeviceInfo: Codable, Equatable, Sendable {
    /// A value this version does not know reads as `other` or `unknown`: a new kind of device must not make a recording unreadable.
    public enum Kind: String, Codable, Sendable {
        case watch, phone, racketSensor = "racket_sensor", other
        public init(from decoder: Decoder) throws { self = Self(rawValue: try String(from: decoder)) ?? .other }
    }
    public enum Placement: String, Codable, Sendable {
        case rightWrist = "right_wrist", leftWrist = "left_wrist", racketHandle = "racket_handle", tripod, other
        static func wrist(_ hand: Hand) -> Placement { hand == .right ? .rightWrist : .leftWrist }
        public init(from decoder: Decoder) throws { self = Self(rawValue: try String(from: decoder)) ?? .other }
    }
    public enum Axes: String, Codable, Sendable {
        case coreMotion = "core_motion", unknown
        public init(from decoder: Decoder) throws { self = Self(rawValue: try String(from: decoder)) ?? .unknown }
    }

    /// A random UUID the app makes once per device; never a serial number.
    public var id: String
    public var kind: Kind
    public var maker: String?
    public var model: String?
    public var os: String?
    public var placement: Placement
    /// `nil` for a camera.
    public var axes: Axes?
    public var note: String?
    public var channels: [DeviceChannel]

    public init(id: String, kind: Kind, maker: String? = nil, model: String? = nil, os: String? = nil, placement: Placement,
                axes: Axes? = nil, note: String? = nil, channels: [DeviceChannel]) {
        self.id = id; self.kind = kind; self.maker = maker; self.model = model; self.os = os
        self.placement = placement; self.axes = axes; self.note = note; self.channels = channels
    }

    /// The file was written by the Watch, which does not know the hands; the session does.
    public func worn(on wrist: Hand) -> DeviceInfo {
        guard [.rightWrist, .leftWrist].contains(placement) else { return self }
        var device = self
        device.placement = .wrist(wrist)
        return device
    }

    /// Health does not tell an app that reading was refused. When that is not known, say `false`:
    /// `MotionChunkWriter` lists the heart rate, the energy and the distance as soon as a first number arrives.
    public static func appleWatch(id: String, model: String?, os: String?, wrist: Hand, readsHeart: Bool) -> DeviceInfo {
        let rate = TennisConfig.sampleRate
        return DeviceInfo(id: id, kind: .watch, maker: "Apple", model: model, os: os, placement: .wrist(wrist),
                          axes: .coreMotion, channels: [
                              DeviceChannel(.acceleration, unit: "g", rateHz: rate),
                              DeviceChannel(.rotation, unit: "°/s", rateHz: rate, limit: TennisConfig.gyroLimitDPS),
                              DeviceChannel(.gravity, unit: "g", rateHz: rate),
                              DeviceChannel(.attitude, unit: "quaternion", rateHz: rate)
                          ] + (readsHeart ? [.heartRate] : []))
    }

    /// `audioRate`: `nil` when the film has no sound.
    public static func iPhone(id: String, model: String?, os: String?, videoHeight: Int, frameRate: Double, audioRate: Double?) -> DeviceInfo {
        var channels = [DeviceChannel(.video, unit: "px", rateHz: frameRate, limit: Double(videoHeight))]
        if let audioRate { channels.append(DeviceChannel(.audio, unit: "Hz", rateHz: audioRate)) }
        return DeviceInfo(id: id, kind: .phone, maker: "Apple", model: model, os: os, placement: .tripod, channels: channels)
    }

    public func channel(_ name: DeviceChannel.Name) -> DeviceChannel? { channels.first { $0.name == name.rawValue } }
    public func measures(_ name: DeviceChannel.Name) -> Bool { channel(name) != nil }

    /// With this channel, if it was not listed yet.
    public func adding(_ channel: DeviceChannel) -> DeviceInfo {
        guard !channels.contains(where: { $0.name == channel.name }) else { return self }
        var device = self
        device.channels.append(channel)
        return device
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(id, forKey: .id)
        try box.encode(kind, forKey: .kind)
        try box.encode(maker, forKey: .maker)
        try box.encode(model, forKey: .model)
        try box.encode(os, forKey: .os)
        try box.encode(placement, forKey: .placement)
        try box.encode(axes, forKey: .axes)
        try box.encode(note, forKey: .note)
        try box.encode(channels, forKey: .channels)
    }

    enum CodingKeys: String, CodingKey { case id, kind, maker, model, os, placement, axes, note, channels }
}
