import Foundation

/// A stroke as the questions that compare need it: also its group and how fast the wrist turned into the ball.
public struct SeasonStroke: Equatable, Sendable {
    public enum Group: Hashable, Sendable {
        case letter(String)
        /// Like no group.
        case odd
        /// Without the jolt of a hit.
        case blind
    }

    public var stroke: AdviceStroke
    /// `nil` when its kind has no groups, or its session has no paths of the wrist.
    public var group: Group?
    public var turnDPS: Double?

    public init(_ stroke: AdviceStroke, group: Group? = nil, turnDPS: Double? = nil) {
        self.stroke = stroke; self.group = group; self.turnDPS = turnDPS
    }

    var own: HandKind { HandKind(hand: stroke.hand, kind: stroke.kind) }
    var isGround: Bool { [.forehand, .backhand].contains(stroke.kind) }
    /// Nothing between standing and running.
    var runs: Bool? {
        guard let speed = stroke.speed, !(TennisConfig.standingBelow..<TennisConfig.runningFrom).contains(speed) else { return nil }
        return speed >= TennisConfig.runningFrom
    }
}

public struct HandKind: Hashable, Sendable {
    public let hand: Hand
    public let kind: StrokeKind

    public init(hand: Hand, kind: StrokeKind) { self.hand = hand; self.kind = kind }
}

public struct SeasonSession: Equatable, Sendable {
    public var startedAt: Date
    public var drill: String?
    /// Every stroke of every kind, by time.
    public var strokes: [SeasonStroke]

    public init(startedAt: Date, drill: String?, strokes: [SeasonStroke]) { self.startedAt = startedAt; self.drill = drill; self.strokes = strokes }
}

/// The ways of hitting one kind with one hand.
public struct KindWays: Equatable, Sendable {
    public var state: StrokeGroups.State
    /// The letter of the largest group.
    public var usual: String

    public init(state: StrokeGroups.State, usual: String) { self.state = state; self.usual = usual }
}

/// What is missing when the grade is `few`.
public enum QuestionGap: String, Codable, CaseIterable, Sendable {
    /// Speeds of the player; results; strokes on the run or standing; sessions that can be compared.
    case video, results, running, sessions
    /// Most sessions are scored only in part.
    case scored
    /// There was something to compare, but too little of it to know.
    case strokes
    /// Long sessions of one drill; the name of the drill; strokes in those sessions.
    case short, drill, played
}

/// Why the ways of hitting could not be told apart.
public enum MixedWays: String, Codable, CaseIterable, Sendable { case none, few, unsure }

/// How many strokes, and how many of them were missed.
public struct MissCount: Equatable, Sendable {
    public var strokes = 0
    public var misses = 0

    public init(strokes: Int = 0, misses: Int = 0) { self.strokes = strokes; self.misses = misses }

    init(_ strokes: [SeasonStroke]) { self.init(strokes: strokes.count, misses: strokes.filter { $0.stroke.isMiss == true }.count) }

    public var share: Double? { strokes == 0 ? nil : Double(misses) / Double(strokes) }
}

/// Two questions over the whole season: does running cost balls, does it get worse towards the end (SPEC section 4, "Hai câu hỏi so sánh").
/// The same steps as `questions.py` and `pages/js/tennis-dashboard-ask.js`. Thousands of strokes take a while, so never on the main actor.
public struct SeasonQuestions: Sendable {
    public typealias Grade = LostReport.Grade

    let sessions: [Played]
    let ways: [HandKind: KindWays]

    /// `sessions`: the oldest first. `ways`: learned from all of them, not only from those up to a milestone.
    public init(_ sessions: [SeasonSession], ways: [HandKind: KindWays]) {
        self.sessions = sessions.map(Played.init)
        self.ways = ways
    }

    /// The place of a stroke in its rally: a ball after a first serve is another task than one in the middle.
    enum Role: Hashable { case first, second, later }

    /// Strokes are compared only with those of the same stratum.
    struct Stratum: Hashable {
        let own: HandKind
        var group: SeasonStroke.Group?
        let role: Role
    }

    struct Played: Sendable {
        let session: SeasonSession
        let roles: [Role]
        /// Places in `strokes` of those with a clear result, of the kinds that were scored nearly all the way.
        let known: [Int]

        var strokes: [SeasonStroke] { session.strokes }

        init(_ session: SeasonSession) {
            self.session = session
            let strokes = session.strokes.map(\.stroke)
            roles = Self.roles(strokes)
            let scored = Set(Dictionary(grouping: strokes, by: \.kind).filter { Advice.isScored($0.value) }.keys)
            known = strokes.indices.filter { strokes[$0].isMiss != nil && scored.contains(strokes[$0].kind) }
        }

        /// Balls that are fed come on after a miss as well; in a rally a miss ends it.
        private static func roles(_ strokes: [AdviceStroke]) -> [Role] {
            let gap = TennisConfig.askRallyGapS
            let after = zip(strokes, strokes.dropFirst()).filter { $0.0.isMiss == true }.map { $1.t - $0.t <= gap }
            let isFed = after.count >= TennisConfig.askFedMisses && 2 * after.filter { $0 }.count > after.count
            var roles: [Role] = []
            for (index, stroke) in strokes.enumerated() {
                guard index > 0 else { roles.append(.first); continue }
                let last = strokes[index - 1], wait = stroke.t - last.t
                if wait <= gap, isFed || last.isMiss != true {
                    roles.append(.later)
                } else {
                    let isAgain = stroke.kind == .overhead && last.kind == .overhead && last.isMiss == true && roles[index - 1] == .first && wait <= TennisConfig.askServeGapS
                    roles.append(isAgain ? .second : .first)
                }
            }
            return roles
        }

        func stratum(_ index: Int, byGroup: Bool = false) -> Stratum {
            Stratum(own: strokes[index].own, group: byGroup ? strokes[index].group : nil, role: roles[index])
        }
    }

    // MARK: Ways of hitting

    func isSplit(_ stroke: SeasonStroke) -> Bool { hasLetter(stroke) && ways[stroke.own]?.state == .split }

    func hasLetter(_ stroke: SeasonStroke) -> Bool { if case .letter = stroke.group { true } else { false } }

    func isUsual(_ stroke: SeasonStroke) -> Bool { ways[stroke.own].map { stroke.group == .letter($0.usual) } ?? false }

    func mixed(_ kinds: [HandKind]) -> MixedWays? {
        let states = kinds.map { ways[$0]?.state }
        if states.contains(nil) { return MixedWays.none }
        return states.contains(.few) ? .few : states.contains(.unsure) ? .unsure : nil
    }

    /// Kinds with enough strokes to matter, in the order in which they are first seen.
    static func used(_ strokes: [SeasonStroke]) -> [HandKind] {
        var (counts, order): ([HandKind: Int], [HandKind]) = ([:], [])
        for own in strokes.filter(\.isGround).map(\.own) {
            if counts[own] == nil { order.append(own) }
            counts[own, default: 0] += 1
        }
        return order.filter { counts[$0, default: 0] >= TennisConfig.adviceMinStrokes }
    }

    // MARK: What is missing

    /// The reason that the player can do something about.
    func gap(_ gap: QuestionGap) -> QuestionGap {
        let played = sessions.filter { !$0.strokes.isEmpty }
        switch gap {
        case .results, .sessions, .running:
            let clear = played.map { (all: $0.strokes.filter { $0.stroke.isMiss != nil }.count, known: $0.known.count) }
            let partly = clear.filter { $0.all > $0.known }.count, whole = clear.filter { $0.all > 0 && $0.all == $0.known }.count
            return partly >= TennisConfig.askHintSessions && partly >= whole ? .scored : gap
        case .short: return 2 * played.filter { $0.session.drill != nil }.count < played.count ? .drill : gap
        default: return gap
        }
    }

    func until(_ look: SeasonLook) -> Date? { look.isEarly ? nil : sessions[look.sessions - 1].session.startedAt }
}
