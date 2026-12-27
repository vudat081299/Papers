import Foundation
import TennisCore
import WatchKit

/// Limits for starting and for going on. A recording takes about 23 MB an hour.
enum RecorderLimits {
    static let minFreeBytesToStart: Int64 = 100_000_000
    static let minFreeBytesToContinue: Int64 = 20_000_000
    static let minBatteryToStart = 0.10
    static let lowBattery = 0.20
    static let firstSampleTimeout = 3.0
    static let transferRetrySeconds = 30.0
    /// How long a launch by the iPhone waits for the session, and how old a stored request may be.
    static let phoneRequestTimeout = 20.0
    static let phoneRequestMaxAge = 120.0
    /// Longer than this without a sample is worth a warning on the wrist.
    static let stallSeconds = 5.0
}

struct DeviceStatus: Equatable, Sendable {
    /// 0–1, or `nil` when the system does not say.
    var battery: Double?
    var isCharging = false
    /// `nil` when it cannot be read.
    var freeBytes: Int64?

    @MainActor
    static func current() -> DeviceStatus {
        let device = WKInterfaceDevice.current()
        device.isBatteryMonitoringEnabled = true
        var status = DeviceStatus()
        if device.batteryLevel >= 0 { status.battery = Double(device.batteryLevel) }
        status.isCharging = device.batteryState == .charging || device.batteryState == .full
        let attributes = try? FileManager.default.attributesOfFileSystem(forPath: NSHomeDirectory())
        status.freeBytes = (attributes?[.systemFreeSize] as? NSNumber)?.int64Value
        return status
    }

    @MainActor
    static var wrist: Hand { WKInterfaceDevice.current().wristLocation == .right ? .right : .left }

    /// Hardware name such as `Watch7,5`: sensor ranges differ between models.
    static var modelIdentifier: String {
        var info = utsname()
        uname(&info)
        return withUnsafeBytes(of: info.machine) { String(decoding: $0.prefix { $0 != 0 }, as: UTF8.self) }
    }
}
