import Foundation
import TennisCore

/// Limits for starting and for going on. A recording takes about 23 MB an hour, and 4 KB more for every swing on a Watch with the fast accelerometer.
enum RecorderLimits {
    static let minFreeBytesToStart: Int64 = 100_000_000
    static let minFreeBytesToContinue: Int64 = 20_000_000
    static let minBatteryToStart = 0.10
    static let start = StartRule(minBattery: minBatteryToStart, minFreeBytes: minFreeBytesToStart, minFreeBytesAfterCut: minFreeBytesToContinue)
    static let lowBattery = 0.20
    static let firstSampleTimeout = 3.0
    static let transferRetrySeconds = 30.0
    /// Before the iPhone is asked what it has: its ack may be on the way. And between two such questions.
    static let askDelay = 3.0
    static let askPause = 10.0
    /// The iPhone may have to open its app and read hours of samples first.
    static let askTimeout = 30.0
    /// How long the page says at least that it asks.
    static let askShown = 1.0
    /// How long a launch by the iPhone waits for the session, and how old a stored request may be.
    static let phoneRequestTimeout = 20.0
    static let phoneRequestMaxAge = 120.0
    /// How long the iPhone may take for what it was asked from here. Closing a long film takes a few seconds.
    static let phoneActionTimeout = 20.0
    /// How long the playing face says that there is no film.
    static let absentNoteSeconds = 15.0
    /// Longer than this without a sample is worth a warning on the wrist.
    static let stallSeconds = 5.0
    /// The iPhone asks for the claps just as long.
    static let clapSeconds = 60.0
}
