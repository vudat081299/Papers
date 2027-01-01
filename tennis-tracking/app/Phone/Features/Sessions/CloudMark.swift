import Foundation

/// Beside the day of the newest session: is it on the web yet? `nil` when nothing is to be said.
enum CloudMark: Equatable {
    case online, waiting

    init?(_ standing: CloudStanding?) {
        switch standing {
        case .online: self = .online
        case .waiting, .refused: self = .waiting
        case .foreign, .removed, .unfinished, .unreadable, nil: return nil
        }
    }

    var text: String { self == .online ? "đã lên web" : "chờ lên web" }
    var symbol: String { self == .online ? "checkmark.icloud" : "icloud.and.arrow.up" }
}

@MainActor
extension CloudCenter {
    /// Nothing before the player has agreed to send.
    func mark(_ session: String) -> CloudMark? { hasAgreed ? CloudMark(standings[session]) : nil }
}
