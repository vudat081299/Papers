import Foundation
import TennisCore

/// The state of the Watch in a few words a player understands.
struct WatchLine: Equatable, Sendable {
    let text: String
    /// Rate and battery, when the Watch has just said them.
    var detail = ""
    var symbol = "applewatch"
    let readiness: Severity

    init(_ text: String, detail: String = "", symbol: String = "applewatch", _ readiness: Severity) {
        self.text = text
        self.detail = detail
        self.symbol = symbol
        self.readiness = readiness
    }

    /// `status`: the last one, only while it is fresh. `wasRecording`: the last one said so, however old it is.
    init(availability: WatchLink.Availability, status: WatchStatus?, wasRecording: Bool = false) {
        switch availability {
        case .unsupported: self.init("Máy này không dùng được với Apple Watch", symbol: "applewatch.slash", .info)
        case .notPaired: self.init("Chưa ghép đôi Apple Watch", symbol: "applewatch.slash", .warning)
        case .appMissing: self.init("iPhone chưa thấy app trên Watch", detail: "Đã cài rồi thì mở app Tennis Tracking trên Watch", symbol: "applewatch.slash", .warning)
        case .unreachable, .reachable:
            if let status {
                self.init(status)
            } else if availability == .reachable {
                self.init("Đã kết nối với Watch", .good)
            } else if wasRecording {
                self.init("Mất liên lạc với Watch", detail: "Lần cuối Watch đang ghi, và nó vẫn tự ghi tiếp", symbol: "applewatch.slash", .warning)
            } else {
                // With its screen off and nothing to record, the app there sleeps.
                self.init("Watch chưa trả lời", detail: "App trên Watch đang ngủ, hoặc Watch ở xa", symbol: "applewatch.slash", .warning)
            }
        }
    }

    private init(_ status: WatchStatus) {
        let battery = status.battery >= 0 ? "Pin \(Format.percent(status.battery))" : ""
        let waves = "applewatch.radiowaves.left.and.right"
        switch status.state {
        case .recording:
            let rate = "\(Int(status.rateHz.rounded())) mẫu/giây"
            self.init("Watch đang ghi", detail: [rate, battery].filter { !$0.isEmpty }.joined(separator: " · "), symbol: waves, .good)
        case .starting: self.init("Watch đang bắt đầu…", symbol: waves, .info)
        case .saving: self.init("Watch đang lưu…", symbol: waves, .info)
        case .failed: self.init(status.problem.isEmpty ? "Watch báo lỗi, xem trên Watch" : status.problem, symbol: "exclamationmark.applewatch", .error)
        case .ready: self.init("Watch sẵn sàng", detail: battery, .good)
        }
    }
}
