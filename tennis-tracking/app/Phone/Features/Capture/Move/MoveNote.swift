/// What the player hears about the place of the phone while it films. Calm: filming goes on, and everything can be put right later on the video.
enum MoveNote: Equatable, Sendable {
    case moved
    /// The pictures do not tell, so the player should look at the lines.
    case unsure

    var isMoved: Bool { self != .unsure }

    var text: String {
        switch self {
        case .moved: return "Máy đã bị xê dịch"
        case .unsure: return "Vạch vàng còn khớp không?"
        }
    }

    /// What is left to do right after Stop. Without a Watch there are no places, so no lines to mark either.
    func afterStop(withoutWatch: Bool) -> String? {
        isMoved ? "Máy đã bị xê dịch." + (withoutWatch ? "" : " Mở buổi này để đánh dấu lại vạch.") : nil
    }
}
