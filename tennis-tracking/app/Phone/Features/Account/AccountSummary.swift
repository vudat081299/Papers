import Foundation

/// What the page of the account says about the sessions.
struct AccountSummary: Equatable {
    let email: String
    var online = 0
    var waiting = 0
    var refused = 0
    /// Deleted on the web page.
    var removed = 0
    /// Belong to another account.
    var foreign = 0
    /// Their notes on this phone are damaged.
    var unreadable = 0
    /// Their strokes, or the plays of a film without a Watch, are not found yet.
    var unfinished = 0
    var lastSync: Date?
    var activity = CloudCenter.Activity.idle
    var isAutomatic = true

    var isRunning: Bool { if case .running = activity { return true } else { return false } }

    /// The player can do something by sending now.
    var needsSync: Bool {
        if case .failed = activity { return true }
        return isRunning || waiting > 0 || refused > 0
    }

    /// The largest words of the page.
    var title: String {
        if isRunning { return "Đang gửi" }
        if waiting > 0 { return "\(waiting) buổi đang chờ" }
        if refused > 0 { return "\(refused) buổi chưa gửi được" }
        if unreadable > 0 { return "\(unreadable) buổi không đọc được" }
        if online > 0, unfinished > 0 { return "Các buổi đã phân tích đều lên web" }
        if online == 0, removed > 0 { return "Không còn buổi nào trên web" }
        return online > 0 ? "Đã lên web hết" : "Chưa có buổi nào để gửi"
    }

    var remark: String {
        switch activity {
        case .running(let done, let total) where total > 0: return "Buổi \(min(done + 1, total)) trên \(total)"
        case .running: return "Đang so với lần gửi trước"
        case .failed(let error): return AccountText.problem(error) + (isAutomatic ? " App sẽ tự thử lại." : "")
        case .idle: break
        }
        if waiting > 0 { return isAutomatic ? "App tự gửi khi có mạng" : "Bấm Đồng bộ ngay để gửi" }
        if unfinished > 0 { return "Chưa phân tích xong: \(unfinished) buổi, xong thì \(isAutomatic ? "app tự gửi" : "bấm Đồng bộ ngay")." }
        if removed > 0 {
            return (online > 0 ? "\(online) buổi xem được trên máy tính. " : "") + "Bạn đã xoá \(removed) buổi khỏi web; muốn gửi lại thì mở buổi ấy, bấm nút ba chấm."
        }
        return online > 0 ? "\(online) buổi xem được trên máy tính" : "Buổi nào tìm xong cú đánh thì được gửi"
    }
}

@MainActor
extension AccountSummary {
    /// `nil` when nobody is signed in.
    init?(_ cloud: CloudCenter) {
        guard let account = cloud.account else { return nil }
        self.init(email: account.email, online: cloud.count(.online), waiting: cloud.count(.waiting), refused: cloud.count(.refused), removed: cloud.count(.removed), foreign: cloud.count(.foreign),
                  unreadable: cloud.count(.unreadable), unfinished: cloud.count(.unfinished),
                  lastSync: cloud.ledger.lastSync.map(Date.init(timeIntervalSince1970:)), activity: cloud.activity, isAutomatic: cloud.ledger.isAutomatic)
    }
}
