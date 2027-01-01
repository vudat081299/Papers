import Foundation
import TennisCore

/// A reason to ask whether the hands of a session were declared right, and what to say. `nil`: nothing to ask, or already answered.
struct HandCheck: Equatable {
    let title: String
    let text: String

    init?(info: SessionInfo, work: SessionWork, items: [StrokeItem]) {
        guard !work.handsConfirmed else { return nil }
        let (racket, watch) = (info.racketHand, info.watchWrist)
        switch work.hands {
        case .racketHandSwapped:
            title = Self.wrongRacketHand
            text = "Bạn khai cầm vợt tay \(racket.title), nhưng các cú giống tay \(racket.other.title) hơn. Nếu đúng vậy, hãy chọn tay \(racket.other.title) ở cả hai mục."
        case .onRacketHand:
            title = Self.wrongHand
            text = "Bạn khai cầm vợt tay \(racket.title), đeo Watch tay \(watch.title). Nhưng các cú trông như Watch nằm ở chính tay cầm vợt. Nếu đúng vậy, hãy chọn cùng một tay ở cả hai mục."
        case .notOnRacketHand:
            title = Self.wrongHand
            text = "Bạn khai cầm vợt và đeo Watch cùng tay \(racket.title). Nhưng các cú trông như Watch nằm ở tay không cầm vợt. Nếu đúng vậy, hãy chọn hai tay khác nhau."
        case .fine, .tooFew, nil:
            guard Self.wereSwapped(items) else { return nil }
            title = Self.wrongRacketHand
            text = "Bạn đã đổi nhiều cú thuận tay thành trái tay hoặc ngược lại. Nếu đã khai nhầm, hãy chọn lại tay cầm vợt."
        }
    }

    private static let wrongRacketHand = "Có thể buổi này khai nhầm tay cầm vợt"
    private static let wrongHand = "Có thể buổi này khai nhầm tay"
    private static let suspicious = 3

    /// Several names the player had to turn from forehand to backhand, or back, point at a wrong racket hand.
    private static func wereSwapped(_ items: [StrokeItem]) -> Bool {
        let swaps: [StrokeKind: StrokeKind] = [.forehand: .backhand, .backhand: .forehand, .forehandVolley: .backhandVolley, .backhandVolley: .forehandVolley]
        let corrected = items.filter { $0.isCorrected && $0.modelKind != nil && $0.modelKind != .unknown && $0.modelKind != $0.kind }
        let swapped = corrected.filter { swaps[$0.modelKind ?? .none] == $0.kind }.count
        return swapped >= suspicious && 2 * swapped > corrected.count
    }
}
