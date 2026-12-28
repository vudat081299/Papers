import Foundation
import TennisCore

/// What can be done with a session. Results first, since everything else is worked out from them, then the misses to watch.
enum SessionAction: Hashable {
    case recordForehands(Int)
    case recordMarked(Int)
    case watchMissedForehands([String])
    case watchMisses([String])

    /// The first one is the button of the page, the others are rows. None without clips to look at.
    static func all(_ items: [StrokeItem], hasClips: Bool) -> [SessionAction] {
        guard hasClips else { return [] }
        let toRecord = items.filter { $0.kind == .forehand && $0.outcome == nil }.count
        let marked = items.filter { $0.isMarked && $0.outcome == nil }.count
        let misses = OutcomeTally(items).misses
        let missedForehands = misses.filter { $0.kind == .forehand }
        var actions: [SessionAction] = []
        if toRecord > 0 { actions.append(.recordForehands(toRecord)) }
        if marked > 0 { actions.append(.recordMarked(marked)) }
        if !missedForehands.isEmpty { actions.append(.watchMissedForehands(missedForehands.map(\.id))) }
        if misses.count > missedForehands.count { actions.append(.watchMisses(misses.map(\.id))) }
        return actions
    }

    var title: String {
        switch self {
        case .recordForehands(let count): return "Chấm \(count) cú thuận tay"
        case .recordMarked(let count): return "Chấm \(count) cú đã đánh dấu"
        case .watchMissedForehands(let ids): return "Xem lại \(ids.count) cú thuận tay hỏng"
        case .watchMisses(let ids): return "Xem lại \(ids.count) cú hỏng"
        }
    }

    var symbol: String {
        switch self {
        case .recordForehands, .recordMarked: return "checkmark"
        case .watchMissedForehands, .watchMisses: return "play.fill"
        }
    }
}
