import SwiftUI
import TennisCore

/// One line about the Watch, in words a player understands.
@MainActor
struct WatchStatusLabel: View {
    let link: WatchLink

    var body: some View {
        // Ticks so an old status turns stale on screen by itself.
        TimelineView(.periodic(from: .now, by: 3)) { context in
            let line = line(now: context.date)
            Label {
                Text(line.text).font(.subheadline)
            } icon: {
                Image(systemName: line.symbol).foregroundStyle(line.tint)
            }
            .accessibilityElement(children: .combine)
        }
    }

    private func line(now: Date) -> (text: String, symbol: String, tint: Color) {
        switch link.availability {
        case .unsupported: return ("Máy này không dùng được với Apple Watch", "applewatch.slash", .secondary)
        case .notPaired: return ("Chưa ghép đôi Apple Watch", "applewatch.slash", .orange)
        case .appMissing: return ("Watch chưa cài app Tennis Tracking", "applewatch.slash", .orange)
        case .unreachable, .reachable: break
        }
        if let status = link.status, link.isFresh(now: now) {
            let battery = status.battery >= 0 ? " · pin \(Int((status.battery * 100).rounded()))%" : ""
            switch status.state {
            case .recording:
                return ("Watch đang ghi · \(Int(status.rateHz.rounded())) mẫu/giây" + battery, "applewatch.radiowaves.left.and.right", .green)
            case .starting: return ("Watch đang bắt đầu…", "applewatch.radiowaves.left.and.right", .accentColor)
            case .saving: return ("Watch đang lưu…", "applewatch.radiowaves.left.and.right", .accentColor)
            case .failed: return (status.problem.isEmpty ? "Watch báo lỗi, xem trên Watch" : status.problem, "exclamationmark.applewatch", .red)
            case .ready: return ("Watch sẵn sàng, chưa ghi" + battery, "applewatch", .green)
            }
        }
        if link.availability == .reachable { return ("Đã kết nối với Watch", "applewatch", .green) }
        return ("Chưa liên lạc được với Watch. Không biết Watch có đang ghi không", "applewatch.slash", .orange)
    }
}
