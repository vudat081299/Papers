/// The line of the live screen about the web page: do the strokes get there, and if not, what is missing?
enum LiveWeb: Equatable, Sendable {
    case signedOut, notAgreed, isOff
    /// Nothing has been sent yet.
    case ready
    case online, failing

    var text: String {
        switch self {
        case .signedOut: return "Đăng nhập để xem trên web"
        case .notAgreed: return "Cho phép gửi để xem trên web"
        case .isOff: return "Tự gửi lên web đang tắt"
        case .ready: return "Sẽ hiện cả trên web"
        case .online: return "Đang lên web"
        case .failing: return "Chưa lên được web, đang thử lại"
        }
    }

    var symbol: String {
        switch self {
        case .signedOut, .notAgreed, .isOff: return "person.crop.circle"
        case .ready: return "icloud"
        case .online: return "checkmark.icloud"
        case .failing: return "exclamationmark.icloud"
        }
    }

    /// Only the player can change it, on the page of the account.
    var leadsToAccount: Bool { [.signedOut, .notAgreed, .isOff].contains(self) }
}

@MainActor
extension LiveWeb {
    /// `nil` when this app has no server: then there is nothing to say.
    init?(_ cloud: CloudCenter, hasArrived: Bool?) {
        guard cloud.isOpen else { return nil }
        if cloud.account == nil {
            self = .signedOut
        } else if !cloud.hasAgreed {
            self = .notAgreed
        } else if cloud.liveUser == nil {
            self = .isOff
        } else {
            self = hasArrived.map { $0 ? .online : .failing } ?? .ready
        }
    }
}
