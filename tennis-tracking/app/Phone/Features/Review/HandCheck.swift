import Foundation
import TennisCore

/// Several names the player had to turn from forehand to backhand, or back, point at a wrong racket hand.
enum HandCheck {
    static let suspicious = 3

    static func looksSwapped(_ items: [StrokeItem]) -> Bool {
        let swaps: [StrokeKind: StrokeKind] = [.forehand: .backhand, .backhand: .forehand, .forehandVolley: .backhandVolley, .backhandVolley: .forehandVolley]
        let corrected = items.filter { $0.isCorrected && $0.modelKind != nil && $0.modelKind != .unknown && $0.modelKind != $0.kind }
        let swapped = corrected.filter { swaps[$0.modelKind ?? .none] == $0.kind }.count
        return swapped >= suspicious && 2 * swapped > corrected.count
    }
}
