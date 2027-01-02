import Foundation
import TennisCore

/// The groups of all strokes, learned from all sessions together: the one place for the advice and for the answers over the season.
/// It takes a while with thousands of strokes: an actor, so never on the main one.
actor StrokeWays {
    typealias Ways = [String: [String: AdviceStroke.Way]]

    /// By session, then by stroke.
    struct Learned: Sendable {
        var kinds: [HandKind: KindWays] = [:]
        /// Every stroke with a path of the wrist.
        var traits: [String: [String: Trait]] = [:]
        /// A group counts for the advice only when its kind is clearly told apart. The same names as on the web page.
        var advice: Ways = [:]
    }

    struct Trait: Sendable {
        var group: SeasonStroke.Group?
        let turnDPS: Double?
    }

    private let library: SessionLibrary
    private let memory = GroupMemory()

    init(library: SessionLibrary) { self.library = library }

    func all(_ sessions: [SessionInfo]) async -> Ways { await learned(sessions).advice }

    /// `sessions`: oldest first.
    func learned(_ sessions: [SessionInfo]) async -> Learned {
        var learned = Learned(), paths: [HandKind: (ways: [SwingWay], ends: [Int])] = [:]
        for info in sessions where info.measuresSwing && !Task.isCancelled {
            guard let bundle = try? await library.bundle(info.sessionID), !bundle.isTooLongForWays, let file = await library.curves(bundle) else { continue }
            let records = file.byStroke
            for (stroke, kind) in bundle.namedStrokes {
                guard let record = records[stroke.eventID], record.path.wrist != nil else { continue }
                learned.traits[info.sessionID, default: [:]][stroke.eventID] = Trait(group: record.path.snapS == nil ? .blind : nil,
                                                                                    turnDPS: SwingCurve.turnIn(record.curve, snapS: record.path.snapS, kind: kind))
            }
            for (kind, ways) in bundle.ways(in: file).ways {
                let own = HandKind(hand: info.racketHand, kind: kind)
                var list = paths[own] ?? ([], [])
                list.ways += ways
                list.ends.append(list.ways.count)
                paths[own] = list
            }
        }
        for (own, list) in paths {
            guard let groups = await memory.groups(of: .init(hand: own.hand, kind: own.kind), list.ways, ends: list.ends) else { continue }
            let counts = Dictionary(groups.letters.compactMap { $0.map { ($0, 1) } }, uniquingKeysWith: +)
            learned.kinds[own] = KindWays(state: groups.state, usual: counts.min { ($1.value, $0.key) < ($0.value, $1.key) }?.key ?? "")
            for (stroke, letter) in zip(list.ways, groups.letters) {
                learned.traits[stroke.session]?[stroke.stroke]?.group = letter.map { .letter($0) } ?? .odd
                if letter == nil || groups.state == .split {
                    learned.advice[stroke.session, default: [:]][stroke.stroke] = letter.map { .group([own.hand.rawValue, own.kind.rawValue, $0].joined(separator: "-")) } ?? .odd
                }
            }
        }
        return learned
    }
}
