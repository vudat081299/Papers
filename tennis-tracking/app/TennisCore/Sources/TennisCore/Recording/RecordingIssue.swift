import Foundation

/// What can be wrong with a recording that is running.
public enum RecordingIssue: Equatable, Sendable {
    case noSamples
    case camera(PhoneState.Warning)
    case batteryLow
    case slowSamples
    case gaps
    /// Worn on the hand without the racket.
    case otherWrist

    /// Worth stopping play for. The others can wait until the player looks for them.
    public var isAlarm: Bool {
        switch self {
        case .noSamples, .camera, .batteryLow: return true
        case .slowSamples, .gaps, .otherWrist: return false
        }
    }

    /// The sensor delivers a little less than asked at times, which costs nothing.
    static let slowBelow = 0.95 * TennisConfig.sampleRate

    /// Worst first.
    public static func all(progress: RecordingProgress, isStalled: Bool, camera: PhoneState.Warning?, isBatteryLow: Bool,
                           isOnOtherWrist: Bool) -> [RecordingIssue] {
        var issues: [RecordingIssue] = []
        if isStalled { issues.append(.noSamples) }
        if let camera { issues.append(.camera(camera)) }
        if isBatteryLow { issues.append(.batteryLow) }
        // Before the first batch is on disk there is no rate to judge, and without samples the reason is said already.
        if progress.sampleCount > 0, !isStalled, progress.rateHz < slowBelow { issues.append(.slowSamples) }
        if progress.gapCount > 0 { issues.append(.gaps) }
        if isOnOtherWrist { issues.append(.otherWrist) }
        return issues
    }
}
