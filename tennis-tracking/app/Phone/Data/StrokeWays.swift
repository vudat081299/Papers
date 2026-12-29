import Foundation
import TennisCore

/// The group of every stroke, learned from all sessions together, for the advice.
actor StrokeWays {
    typealias Ways = [String: [String: AdviceStroke.Way]]

    private typealias Kind = GroupMemory.Kind

    private let repository: SessionRepository
    private let memory = GroupMemory()

    init(repository: SessionRepository) { self.repository = repository }

    /// By session, then by stroke. `sessions`: oldest first.
    func all(_ sessions: [SessionInfo]) async -> Ways {
        var strokes: [Kind: (ways: [SwingWay], ends: [Int])] = [:]
        for info in sessions where info.measuresSwing && !Task.isCancelled {
            guard let bundle = try? await repository.bundle(info.sessionID), let file = await repository.curves(bundle) else { continue }
            for (kind, ways) in bundle.ways(in: file).ways {
                var list = strokes[Kind(hand: info.racketHand, kind: kind)] ?? ([], [])
                list.ways += ways
                list.ends.append(list.ways.count)
                strokes[Kind(hand: info.racketHand, kind: kind)] = list
            }
        }
        var result: Ways = [:]
        for (kind, list) in strokes {
            guard let groups = await memory.groups(of: kind, list.ways, ends: list.ends) else { continue }
            for (stroke, letter) in zip(list.ways, groups.letters) {
                result[stroke.session, default: [:]][stroke.stroke] = Self.way(kind, letter, groups.state)
            }
        }
        return result
    }

    /// The same names as on the web page. A group counts only when the kind is clearly told apart.
    private static func way(_ kind: Kind, _ letter: String?, _ state: StrokeGroups.State) -> AdviceStroke.Way? {
        guard let letter else { return .odd }
        return state == .split ? .group([kind.hand.rawValue, kind.kind.rawValue, letter].joined(separator: "-")) : nil
    }
}
