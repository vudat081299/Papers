import Foundation
import TennisCore

/// How well something is prepared or going. `Severity` gives it a colour and a symbol.
enum Readiness: Equatable, Sendable { case good, info, warning, error }

/// The state of the Watch in a few words a player understands.
struct WatchLine: Equatable, Sendable {
    let text: String
    /// Rate and battery, when the Watch has just said them.
    var detail = ""
    var symbol = "applewatch"
    let readiness: Readiness

    init(_ text: String, detail: String = "", symbol: String = "applewatch", _ readiness: Readiness) {
        self.text = text
        self.detail = detail
        self.symbol = symbol
        self.readiness = readiness
    }

    /// `status`: the last one, only while it is fresh.
    init(availability: WatchLink.Availability, status: WatchStatus?) {
        switch availability {
        case .unsupported: self.init("Máy này không dùng được với Apple Watch", symbol: "applewatch.slash", .info)
        case .notPaired: self.init("Chưa ghép đôi Apple Watch", symbol: "applewatch.slash", .warning)
        case .appMissing: self.init("Watch chưa cài app Tennis Tracking", symbol: "applewatch.slash", .warning)
        case .unreachable, .reachable:
            if let status {
                self.init(status)
            } else if availability == .reachable {
                self.init("Đã kết nối với Watch", .good)
            } else {
                self.init("Chưa liên lạc được với Watch", detail: "Không biết Watch có đang ghi không", symbol: "applewatch.slash", .warning)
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
