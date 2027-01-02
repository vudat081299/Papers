import Foundation

/// Where the player loses the most balls.
public struct LostReport: Equatable, Sendable {
    public enum Grade: String, Codable, Sendable { case clear, hint, none, few }
    /// What is missing when the grade is `few`. `strokes`: there was something to compare, but too little of it to know.
    public enum Missing: String, Codable, Sendable { case results, cells, sessions, strokes }

    /// The whole of a kind, a kind from one place, or a kind played one way. The two hands never share a cell.
    public struct Cell: Equatable, Sendable {
        public enum Scope: Equatable, Sendable {
            case kind
            case zone(StandingZone)
            case way(String)
        }

        public let hand: Hand
        public let kind: StrokeKind
        public let scope: Scope
        public internal(set) var strokes = 0
        public internal(set) var misses = 0
        /// How much more is missed here than elsewhere, pulled towards 0: the cell that is named is the one that stands out.
        public internal(set) var extra = 0.0
        /// The strokes it stands out from: the rest of its kind, or of all kinds of its hand for a whole kind.
        public internal(set) var otherStrokes = 0
        public internal(set) var otherMisses = 0
        /// The player has sessions of both hands, so the hand has to be named.
        public internal(set) var isOneOfTwoHands = false
        var pooled = PooledSlope()

        /// Balls lost on top of what the other strokes lose.
        var score = 0.0

        public func holds(_ stroke: AdviceStroke) -> Bool {
            guard stroke.hand == hand, stroke.kind == kind else { return false }
            switch scope {
            case .kind: return true
            case .zone(let zone): return stroke.zone == zone
            case .way(let id): return stroke.way == .group(id)
            }
        }
    }

    public internal(set) var grade: Grade
    public internal(set) var missing: Missing?
    /// About how many more strokes with a clear result, when it is too early to know.
    public internal(set) var needed = 0
    /// Strokes that were compared, and how many of them were missed.
    public let strokes: Int
    public let misses: Int
    /// Sessions behind `top`.
    public var sessions: Int { top?.pooled.sessions ?? 0 }
    public var top: Cell?
    var tests = 0

    public var isFound: Bool { grade == .clear || grade == .hint }
}

extension Advice {
    static let ground: [StrokeKind] = [.forehand, .backhand, .forehandVolley, .backhandVolley]

    /// `sessions`: oldest first, the strokes of each by time.
    public static func lost(_ sessions: [[AdviceStroke]]) -> LostReport {
        let (played, look) = looked(sessions)
        var report = compared(played)
        if report.grade != .few, look.isEarly || (report.grade == .none && look.have < TennisConfig.adviceEnough) {
            (report.grade, report.missing) = (.few, .strokes)
        }
        if report.grade == .few { report.needed = look.missing }
        report.top?.isOneOfTwoHands = Set(sessions.joined().map(\.hand)).count > 1
        return report
    }

    /// The strokes that the advice looks at, session by session. The places of the misses use the same ones.
    public static func recent(_ sessions: [[AdviceStroke]]) -> [[AdviceStroke]] { looked(sessions).strokes }

    private static func looked(_ sessions: [[AdviceStroke]]) -> (strokes: [[AdviceStroke]], look: SeasonLook) {
        let played = sessions.map(grounds).filter { !$0.isEmpty }
        let look = SeasonLook(played.map(\.count), least: TennisConfig.askHintSessions)
        return (Array(played.prefix(look.sessions).suffix(TennisConfig.adviceSessions)), look)
    }

    private static func compared(_ sessions: [[AdviceStroke]]) -> LostReport {
        var played = sessions
        let hasPlaces = played.joined().filter { $0.zone != nil }.count * 2 >= played.joined().count
        if hasPlaces { played = played.map { $0.filter { $0.zone != nil } }.filter { !$0.isEmpty } }
        let strokes = Array(played.joined())
        let misses = strokes.filter { $0.isMiss == true }.count
        func few(_ missing: LostReport.Missing, _ tests: Int = 0) -> LostReport {
            LostReport(grade: .few, missing: missing, strokes: strokes.count, misses: misses, tests: tests)
        }
        guard strokes.count >= 2 * TennisConfig.adviceMinStrokes, misses > 0 else { return few(.results) }
        let cells = cells(strokes, hasPlaces: hasPlaces)
        guard cells.count > 1 else { return few(.cells) }

        var top = standingOut(measured(cells, in: played))
        let others = strokes.filter { $0.hand == top.hand && !top.holds($0) && (top.scope == .kind || $0.kind == top.kind) }
        (top.otherStrokes, top.otherMisses) = (others.count, others.filter { $0.isMiss == true }.count)
        let grade = top.pooled.grade
        return LostReport(grade: grade, missing: grade == .few ? .sessions : nil, strokes: strokes.count, misses: misses, top: top, tests: cells.count)
    }

    /// Strokes with a clear result, of the kinds that were scored nearly all the way.
    static func known(_ session: [AdviceStroke]) -> [AdviceStroke] {
        let scored = Set(Dictionary(grouping: session, by: \.kind).filter { isScored($0.value) }.keys)
        return session.filter { $0.isMiss != nil && scored.contains($0.kind) }
    }

    static func grounds(_ session: [AdviceStroke]) -> [AdviceStroke] { known(session).filter { ground.contains($0.kind) } }

    private static func cells(_ strokes: [AdviceStroke], hasPlaces: Bool) -> [LostReport.Cell] {
        Hand.allCases.flatMap { hand -> [LostReport.Cell] in
            let mine = strokes.filter { $0.hand == hand }
            return ground.flatMap { kind -> [LostReport.Cell] in
                let own = mine.filter { $0.kind == kind }
                let ways = Set(own.compactMap { stroke -> String? in if case .group(let id) = stroke.way { id } else { nil } }).sorted()
                let scopes: [LostReport.Cell.Scope] = [.kind] + (hasPlaces ? StandingZone.allCases.map { .zone($0) } : []) + ways.map { .way($0) }
                return scopes.compactMap { scope in
                    var cell = LostReport.Cell(hand: hand, kind: kind, scope: scope)
                    let inside = own.filter(cell.holds)
                    // The whole of a kind is compared with the other kinds of the same hand.
                    let most = TennisConfig.advicePart * Double(scope == .kind ? mine.count : own.count)
                    guard inside.count >= TennisConfig.adviceMinStrokes, Double(inside.count) <= most else { return nil }
                    cell.strokes = inside.count
                    cell.misses = inside.filter { $0.isMiss == true }.count
                    return cell
                }
            }
        }
    }

    private static func measured(_ cells: [LostReport.Cell], in sessions: [[AdviceStroke]]) -> [LostReport.Cell] {
        let count = Double(cells.count)
        var cells = cells
        for index in cells.indices {
            let cell = cells[index]
            var pooled = PooledSlope(sessions.map { session in
                SessionSlope(x: session.map { cell.holds($0) ? 1 : 0 }, y: session.map { $0.isMiss == true ? 1 : 0 }, by: [session.map(\.t)])
            }, level: 0.05 / count)
            pooled.p = (pooled.d ?? 0) > 0 ? min(1, pooled.p * count) : 1
            cells[index].pooled = pooled
        }
        // How much cells really differ, beyond chance.
        let real = max(1e-6, cells.reduce(0) { sum, cell in
            guard let d = cell.pooled.d, let se = cell.pooled.se else { return sum }
            return sum + (d * d - se * se) / count
        })
        for index in cells.indices {
            guard let d = cells[index].pooled.d, let se = cells[index].pooled.se else { continue }
            cells[index].extra = d * real / (real + se * se)
            cells[index].score = Double(cells[index].strokes) * cells[index].extra
        }
        return cells
    }

    /// The cell that loses the most balls, of those that differ at all when there are any.
    private static func standingOut(_ cells: [LostReport.Cell]) -> LostReport.Cell {
        let passed = cells.filter { $0.pooled.p < TennisConfig.askHint }
        let choice = passed.isEmpty ? cells : passed
        // A whole kind only when no part of it explains the loss.
        let fair = choice.filter { cell in
            cell.scope != .kind || choice.allSatisfy { $0.scope == .kind || $0.hand != cell.hand || $0.kind != cell.kind || cell.score > TennisConfig.adviceWhole * $0.score }
        }
        var top = fair.max { $0.score < $1.score } ?? choice[0]
        if let low = top.pooled.low { top.extra = max(low, top.extra) }
        return top
    }
}
