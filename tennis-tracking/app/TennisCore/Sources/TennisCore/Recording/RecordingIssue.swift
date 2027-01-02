import Foundation

/// What can be wrong with a recording that is running.
public enum RecordingIssue: Equatable, Sendable {
    case noSamples
    case camera(PhoneState.Warning)
    case batteryLow
    case slowSamples
    case gaps

    /// Worth stopping play for. The others can wait until the player looks for them.
    public var isAlarm: Bool {
        switch self {
        case .noSamples, .camera, .batteryLow: return true
        case .slowSamples, .gaps: return false
        }
    }

    /// The sensor delivers a little less than asked at times, which costs nothing.
    static let slowBelow = 0.95 * TennisConfig.sampleRate

    /// Worst first.
    public static func all(progress: RecordingProgress, isStalled: Bool, camera: PhoneState.Warning?, isBatteryLow: Bool) -> [RecordingIssue] {
        var issues: [RecordingIssue] = []
        if isStalled { issues.append(.noSamples) }
        if let camera { issues.append(.camera(camera)) }
        if isBatteryLow { issues.append(.batteryLow) }
        // Before the first batch is on disk there is no rate to judge, nor with a single sample. Without samples the reason is said already.
        if progress.sampleCount > 0, progress.rateHz > 0, !isStalled, progress.rateHz < slowBelow { issues.append(.slowSamples) }
        if progress.gapCount > 0 { issues.append(.gaps) }
        return issues
    }
}
