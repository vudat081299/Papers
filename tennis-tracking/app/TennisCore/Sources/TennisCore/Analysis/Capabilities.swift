/// What can be worked out from a session.
public enum Capability: CaseIterable, Sendable {
    case strokes, kinds, swingSpeed, places, plays, heart
}

/// Asked before an analysis runs or a part of a screen is shown.
public struct Capabilities: Equatable, Sendable {
    public enum State: Equatable, Sendable {
        case available
        /// No device of the session measures it.
        case notMeasured
        /// A device measures it, but its data is not here.
        case lost
    }

    private var states: [Capability: State] = [:]

    /// `motion`: `nil` when nothing of the Watch is here. Recordings from before the device block come from an Apple Watch and an iPhone.
    public init(motion: MotionManifest?, film: FilmRecord?, hasVideo: Bool) {
        let watch = motion.map { $0.device ?? .appleWatch(id: "", model: nil, os: nil, wrist: .right, readsHeart: $0.heart != nil) }
        let expectsWatch = film?.withoutWatch != true

        func fromMotion(_ channels: [DeviceChannel.Name], also fits: Bool = true) -> State {
            guard let motion, let watch else { return expectsWatch ? .lost : .notMeasured }
            guard fits, channels.allSatisfy(watch.measures) else { return .notMeasured }
            return motion.sampleCount > 0 ? .available : .lost
        }
        func fromFilm(_ channel: DeviceChannel.Name) -> State {
            guard film?.device.measures(channel) ?? hasVideo else { return .notMeasured }
            return hasVideo ? .available : .lost
        }

        states[.strokes] = fromMotion([.rotation])
        states[.swingSpeed] = states[.strokes]
        let rate = watch?.channel(.rotation)?.rateHz ?? motion?.sampleRate ?? 0
        states[.kinds] = fromMotion([.rotation, .acceleration, .gravity], also: watch?.axes == .coreMotion && rate >= TennisConfig.kindMinRate)
        states[.places] = fromFilm(.video)
        states[.plays] = fromFilm(.audio)
        states[.heart] = motion?.heart?.isEmpty == false ? .available : fromMotion([.heartRate]) == .notMeasured ? .notMeasured : .lost
    }

    public func state(_ capability: Capability) -> State { states[capability] ?? .notMeasured }
    public func has(_ capability: Capability) -> Bool { state(capability) == .available }
}
