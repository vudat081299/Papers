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
    /// Of the film: more pictures fill the storage faster.
    var framesPerSecond = 60

    var minutesLeft: Double? { freeBytes.map { CaptureSafety.minutesLeft(freeBytes: $0, framesPerSecond: framesPerSecond) } }
}

/// The camera is not filming although nobody pressed Stop. The recording stays open and goes on by itself, unless the player paused it.
enum CameraPause: Equatable, Sendable {
    case player, call, otherApp, background, heat, unknown

    /// Part of a sentence, also shown on the Watch.
    var reason: String {
        switch self {
        case .player: return "bạn đã tạm dừng"
        case .call: return "có cuộc gọi hoặc app khác đang dùng micro"
        case .otherApp: return "app khác đang dùng camera"
        case .background: return "app trên iPhone bị rời khỏi màn hình hoặc máy bị khoá"
        case .heat: return "iPhone quá nóng"
        case .unknown: return "camera gặp lỗi"
        }
    }

    var advice: String {
        switch self {
        case .player: return "Bấm Quay tiếp thì camera mở lại."
        case .call: return "Kết thúc cuộc gọi thì app tự quay tiếp."
        case .otherApp: return "Đóng app kia thì app tự quay tiếp."
        case .background: return "Mở lại app này thì app tự quay tiếp."
        case .heat: return "Máy nguội thì app tự quay tiếp."
        case .unknown: return "App đang thử mở lại camera."
        }
    }

    /// The encoder does not survive the background, so the file is closed while there is still time.
    /// During a break of the player it can be looked at, and nothing is lost if the app is closed.
    var closesFile: Bool { self == .background || self == .player }

    /// Only the player ends a pause of the player: the end of a call or a cooler phone must not start filming a private talk.
    var endsByItself: Bool { self != .player }

    /// One thing often leads to another, and then the first reason is the real one. The player's own always counts.
    static func reason(now: CameraPause?, new: CameraPause) -> CameraPause { new == .player ? new : now ?? new }

    /// Let the phone cool for a while, or it would stop again after a few seconds.
    static let minCoolingSeconds = 60.0

    static func canResumeAfterHeat(_ now: CaptureConditions, pausedFor seconds: Double) -> Bool {
        now.heat < .critical && seconds >= minCoolingSeconds
    }
}

enum CaptureSafety {
    enum Verdict: Equatable, Sendable {
        case fine
        case warn(String)
        /// Stop filming for now and go on when the reason is gone.
        case pause(CameraPause)
        /// Close the file; the reason, the first half of a sentence, will not go away by itself. `advice`: what to do before the next Start.
        case stop(String, advice: String)
    }

    /// Longer than the camera needs to deliver its first picture.
    static let maxSecondsWithoutFrames = 3.0
    static func videoBitsPerSecond(_ framesPerSecond: Int) -> Double { framesPerSecond > 30 ? 12_000_000 : 8_000_000 }
    static let audioBitsPerSecond = 96_000.0
    /// Closing the file and receiving the Watch recording both need room.
    static let reserveBytes: Int64 = 1_000_000_000

    static func minutesLeft(freeBytes: Int64, framesPerSecond: Int) -> Double {
        max(0, Double(freeBytes - reserveBytes)) * 8 / (videoBitsPerSecond(framesPerSecond) + audioBitsPerSecond) / 60
    }

    static func evaluate(_ now: CaptureConditions) -> Verdict {
        if let free = now.freeBytes, free < reserveBytes { return .stop("Bộ nhớ iPhone sắp hết", advice: "Mở một buổi cũ, bấm nút ba chấm, chọn Chỉ xoá video, giữ số liệu.") }
        if let battery = now.battery, battery <= 0.05, !now.isCharging {
            return .stop("Pin iPhone còn dưới 5%", advice: "Cắm sạc rồi thử lại.")
        }
        if now.heat == .critical { return .pause(.heat) }
        if now.heat == .hot { return .warn("iPhone đang nóng") }
        if let minutes = now.minutesLeft, minutes < 20 {
            return .warn("Chỉ còn quay được \(Int(minutes)) phút")
        }
        if let battery = now.battery, battery <= 0.15, !now.isCharging { return .warn("Pin còn \(Int(battery * 100))%") }
        return .fine
    }
}
