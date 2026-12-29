import Foundation
import os
import TennisCore

/// Goes to the system log and to `log.txt` of the session being recorded. No personal data.
enum Log {
    enum Area: String { case app, data, session, capture, writer, analysis, watch, transfer, workout, sensor, cloud }

    static let file = SessionLog()

    static func note(_ area: Area, _ text: String) {
        logger(area).notice("\(text, privacy: .public)")
        file.write("\(area.rawValue): \(text)")
    }

    static func fail(_ area: Area, _ text: String, _ error: Error?) {
        let line = "FAILED \(text)" + (error.map { " · " + SessionLog.describe($0) } ?? "")
        logger(area).error("\(line, privacy: .public)")
        file.write("\(area.rawValue): \(line)")
    }

    private static func logger(_ area: Area) -> Logger {
        Logger(subsystem: Bundle.main.bundleIdentifier ?? "TennisTracking", category: area.rawValue)
    }
}
