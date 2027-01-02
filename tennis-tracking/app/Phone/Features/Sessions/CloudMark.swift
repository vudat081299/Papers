import Foundation

/// Is a session on the web yet? Shown as a picture; VoiceOver reads `text`. `nil` when nothing is to be said.
enum CloudMark: Equatable {
    case online, waiting, refused, removed, fuller

    init?(_ standing: CloudStanding?) {
        switch standing {
        case .online: self = .online
        case .waiting: self = .waiting
        case .refused: self = .refused
        case .removed: self = .removed
        case .fuller: self = .fuller
        case .foreign, .unfinished, .unreadable, nil: return nil
        }
    }

    var text: String {
        switch self {
        case .online: return "đã lên web"
        case .waiting: return "chờ lên web"
        case .refused: return "web không nhận"
        case .removed: return "đã xoá trên web"
        case .fuller: return "web có bản đủ hơn"
        }
    }

    /// Beside the picture, only where something went wrong.
    var remark: String? {
        switch self {
        case .online, .waiting: return nil
        case .refused, .removed, .fuller: return text
        }
    }

    var symbol: String {
        switch self {
        case .online: return "checkmark.icloud"
        case .waiting: return "icloud.and.arrow.up"
        case .refused, .fuller: return "exclamationmark.icloud"
        case .removed: return "xmark.icloud"
        }
    }
}

@MainActor
extension CloudCenter {
    /// Nothing before the player has agreed to send.
    func mark(_ session: String) -> CloudMark? { hasAgreed ? CloudMark(standings[session]) : nil }
}
