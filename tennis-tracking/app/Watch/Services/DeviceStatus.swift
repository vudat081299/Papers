import Foundation
import TennisCore
import WatchKit

struct DeviceStatus: Equatable, Sendable {
    /// 0–1, or `nil` when the system does not say.
    var battery: Double?
    var isCharging = false
    /// `nil` when it cannot be read.
    var freeBytes: Int64?

    var isBatteryLow: Bool { (battery ?? 1) <= RecorderLimits.lowBattery && !isCharging }
    var isStorageLow: Bool { (freeBytes ?? .max) < RecorderLimits.minFreeBytesToStart }

    @MainActor
    static func current() -> DeviceStatus {
        let device = WKInterfaceDevice.current()
        device.isBatteryMonitoringEnabled = true
        var status = DeviceStatus()
        if device.batteryLevel >= 0 { status.battery = Double(device.batteryLevel) }
        status.isCharging = device.batteryState == .charging || device.batteryState == .full
        status.freeBytes = Device.freeBytes
        return status
    }

    @MainActor
    static var wrist: Hand { WKInterfaceDevice.current().wristLocation == .right ? .right : .left }
}
