import Foundation

/// What the player hears about the place of the phone while it films. Calm: filming goes on, and everything can be put right later on the video.
enum MoveNote: Equatable, Sendable {
    case moved(at: Date)
    /// The pictures do not tell, so the player should look at the lines.
    case unsure

    var isMoved: Bool { self != .unsure }

    func text(hasLines: Bool) -> String {
        switch self {
        case .moved(let date):
            let what = "Máy đã bị xê dịch lúc \(Format.time(date))."
            return what + (hasLines ? " Từ lúc ấy chỗ đứng để trống, tới khi bạn đánh dấu lại vạch: bây giờ hay ở nhà đều được." : " Khi đánh dấu vạch trên video, bạn làm hai lần: trước và sau lúc ấy.")
        case .unsure: return "App chưa rõ máy có bị xê dịch không. Vạch vàng còn trùng vạch thật không?"
        }
    }

    /// What is left to do right after Stop.
    var afterStop: String? {
        guard case .moved(let date) = self else { return nil }
        return "Máy đã bị xê dịch lúc \(Format.time(date)). Mở buổi này để đánh dấu vạch từ lúc ấy."
    }
}
