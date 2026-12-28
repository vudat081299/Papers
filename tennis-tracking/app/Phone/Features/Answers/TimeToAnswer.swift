import Foundation
import TennisCore

/// How much longer the first answer takes if the player goes on as lately. A guess, so it is left out when the past sessions allow none.
enum TimeToAnswer: Equatable, Sendable {
    /// The strokes are already filmed; only their results are missing.
    case recordingIsEnough
    case sessions(Int)

    private static let recentSessions = 5
    private static let minUsefulSessions = 2

    /// `sessions`: oldest first.
    init?(_ sessions: [SessionRows], goal: Int) {
        let supplies = sessions.map(Supply.init)
        let have = Supply.sum(supplies)
        let missing = [
            (count: goal - have.running - have.standing, supply: \Supply.strokes),
            (count: TennisConfig.missMinGroup - have.running, supply: \Supply.running),
            (count: TennisConfig.missMinGroup - have.standing, supply: \Supply.standing),
            (count: TennisConfig.missMinSessions - have.sessions, supply: \Supply.sessions),
        ].filter { $0.count > 0 }
        if missing.isEmpty {
            guard have.open > 0 else { return nil }
            self = .recordingIsEnough
            return
        }
        // A session that gave nothing is part of the pace too.
        let recent = supplies.suffix(Self.recentSessions)
        let pace = Supply.sum(recent)
        guard pace.sessions >= Self.minUsefulSessions else { return nil }
        self = .sessions(missing.map { need in
            Int((Double(need.count * recent.count) / Double(pace[keyPath: need.supply])).rounded(.up))
        }.max() ?? 0)
    }

    var text: String {
        switch self {
        case .recordingIsEnough: return "Chấm nốt các buổi đã quay là có thể đủ"
        case .sessions(let count): return "Theo nhịp này, chừng \(count) buổi nữa"
        }
    }
}

/// What a session gives the analysis once all its strokes have a result.
private struct Supply {
    var running = 0
    var standing = 0
    var open = 0
    var sessions = 0
    var strokes: Int { running + standing }

    init(_ session: SessionRows) {
        // A result that is still open can only be recorded with the film.
        let usable = session.rows.filter { OutcomeQueue.countsForMisses($0) && ($0.outcome.map { $0 != .unsure } ?? session.filmed.contains($0.eventID)) }
        let running = usable.filter { $0.movement == .running }.count
        // Without both groups the analysis leaves the session out.
        guard running > 0, running < usable.count else { return }
        self.running = running
        standing = usable.count - running
        open = usable.filter { $0.outcome == nil }.count
        sessions = 1
    }

    private init() {}

    static func sum<Supplies: Sequence>(_ supplies: Supplies) -> Supply where Supplies.Element == Supply {
        supplies.reduce(into: Supply()) { sum, supply in
            sum.running += supply.running
            sum.standing += supply.standing
            sum.open += supply.open
            sum.sessions += supply.sessions
        }
    }
}
