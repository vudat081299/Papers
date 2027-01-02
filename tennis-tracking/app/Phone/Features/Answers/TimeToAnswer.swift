import Foundation
import TennisCore

/// How much longer an answer takes if the player goes on as lately. A guess, so it is left out when the past sessions allow none.
enum TimeToAnswer: Equatable, Sendable {
    /// The strokes are already filmed; only their results are missing.
    case recordingIsEnough
    case sessions(Int)

    private static let recentSessions = 5
    private static let minUsefulSessions = 2

    /// `sessions`: oldest first. `missing`: strokes with a clear result, of those that `counts` takes.
    init?(_ sessions: [SessionRows], missing: Int, counts: (ShotRow) -> Bool) {
        guard missing > 0 else { return nil }
        // A result that is still open can only be recorded with the film.
        let supplies = sessions.map { session in
            let own = session.rows.filter(counts)
            return (known: own.filter { $0.outcome?.isMiss != nil }.count, open: own.filter { $0.outcome == nil && session.filmed.contains($0.eventID) }.count)
        }
        let left = missing - supplies.reduce(0) { $0 + $1.open }
        guard left > 0 else {
            self = .recordingIsEnough
            return
        }
        // A session that gave nothing is part of the pace too.
        let recent = supplies.suffix(Self.recentSessions).map { $0.known + $0.open }
        guard recent.filter({ $0 > 0 }).count >= Self.minUsefulSessions else { return nil }
        self = .sessions(Int((Double(left * recent.count) / Double(recent.reduce(0, +))).rounded(.up)))
    }

    var text: String {
        switch self {
        case .recordingIsEnough: return "Chấm nốt các buổi đã quay là có thể đủ"
        case .sessions(let count): return "Theo nhịp này, chừng \(count) buổi nữa"
        }
    }
}
