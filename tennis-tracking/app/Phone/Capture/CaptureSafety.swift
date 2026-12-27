import Foundation

/// When to warn and when to close the file before the system does it for us.
struct CaptureConditions: Equatable, Sendable {
    enum Heat: Int, Comparable, Sendable {
        case normal, warm, hot, critical
        static func < (a: Heat, b: Heat) -> Bool { a.rawValue < b.rawValue }
    }

    var heat: Heat = .normal
    /// 0…1, or `nil` when unknown.
    var battery: Double?
    var isCharging = false
    var freeBytes: Int64?
}

enum CaptureSafety {
    enum Verdict: Equatable, Sendable {
        case fine
        case warn(String)
        case stop(String)
    }

    static let videoBitsPerSecond = 12_000_000.0
    static let audioBitsPerSecond = 96_000.0
    /// Closing the file and receiving the Watch recording both need room.
    static let reserveBytes: Int64 = 1_000_000_000

    static func minutesLeft(freeBytes: Int64) -> Double {
        max(0, Double(freeBytes - reserveBytes)) * 8 / (videoBitsPerSecond + audioBitsPerSecond) / 60
    }

    static func evaluate(_ now: CaptureConditions) -> Verdict {
        if now.heat == .critical { return .stop("iPhone quá nóng nên đã dừng quay. Video đã được lưu.") }
        if let free = now.freeBytes, free < reserveBytes { return .stop("Bộ nhớ sắp hết nên đã dừng quay. Video đã được lưu.") }
        if let battery = now.battery, battery <= 0.05, !now.isCharging {
            return .stop("Pin còn dưới 5% nên đã dừng quay. Video đã được lưu.")
        }
        if now.heat == .hot { return .warn("iPhone đang nóng. Che nắng cho máy nếu được.") }
        if let free = now.freeBytes, minutesLeft(freeBytes: free) < 20 {
            return .warn("Bộ nhớ chỉ còn đủ quay khoảng \(Int(minutesLeft(freeBytes: free))) phút.")
        }
        if let battery = now.battery, battery <= 0.15, !now.isCharging { return .warn("Pin còn \(Int(battery * 100))%. Nên cắm sạc dự phòng.") }
        return .fine
    }
}
