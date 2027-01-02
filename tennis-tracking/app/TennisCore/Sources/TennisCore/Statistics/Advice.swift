import Foundation

/// A stroke as the advice needs it.
public struct AdviceStroke: Equatable, Sendable {
    public var id: String
    /// Seconds into the session.
    public var t: Double
    public var kind: StrokeKind
    public var outcome: ShotOutcome?
    public var depthM: Double?
    public var runMPS: Double?
    public var way: Way?
    public var isMarked: Bool
    public var canWatch: Bool
    /// As in `ShotRow`: it stays true when the film is deleted, and then nothing can be watched.
    public var filmed: Bool?
    public var hand: Hand

    public enum Way: Hashable, Sendable {
        /// Its group, when its kind is told apart.
        case group(String)
        /// Like no group.
        case odd
    }

    public init(id: String, t: Double, kind: StrokeKind, outcome: ShotOutcome? = nil, depthM: Double? = nil, runMPS: Double? = nil, way: Way? = nil,
                isMarked: Bool = false, canWatch: Bool = true, filmed: Bool? = nil, hand: Hand = .right) {
        self.id = id; self.t = t; self.kind = kind; self.outcome = outcome; self.depthM = depthM; self.runMPS = runMPS; self.way = way
        self.isMarked = isMarked; self.canWatch = canWatch; self.filmed = filmed; self.hand = hand
    }

    public var isDue: Bool { ShotRow.isDue(outcome, filmed: filmed) }
    var isMiss: Bool? { outcome?.isMiss }
    var zone: StandingZone? { Advice.zone(depthM) }
    /// Rounded as in the export: 1.997 m/s is running for the page and for the app.
    var speed: Double? { Advice.rounded(runMPS) }
}

/// Where the player stood behind the baseline: in the court, up to 1 m, up to 2 m, further.
public enum StandingZone: String, Codable, CaseIterable, Sendable { case inside, near, mid, far }

/// What to do in the next session.
public enum NextPractice: Equatable, Sendable {
    /// One thing to try. Whether it helps, only a trial can tell.
    public enum Attempt: String, Codable, CaseIterable, Sendable {
        case closer, back, early, margin
        case otherWay = "other_way"
    }

    case attempt(Attempt, LostReport.Cell)
    /// There were enough strokes to know, and nothing is missed clearly more: go on as before.
    case keep
    /// Too early to know. `LostReport.missing` says what is missing, `LostReport.needed` about how many strokes.
    case record
}

public enum ReviewReason: String, Codable, CaseIterable, Sendable { case marked, lost, pair, odd, running, miss }

/// How many strokes of one kind went in.
public struct KindRate: Equatable, Sendable {
    public let kind: StrokeKind
    public let strokes: Int
    /// With a clear result.
    public let known: Int
    public let landed: Int
    /// `nil` with too few results, or when not nearly all were scored.
    public let share: Double?
}

/// Which strokes to watch, what to try next, how a session was (SPEC section 4, "Lời khuyên"). The same steps as `losses.py` and
/// `pages/js/tennis-dashboard-advice.js`: the app and the page have to say the same from the same strokes.
public enum Advice {
    /// Rounded first, as in the export: 0.996 m is one metre for the page and for the app.
    public static func zone(_ depthM: Double?) -> StandingZone? {
        guard let depth = rounded(depthM) else { return nil }
        return depth < 0 ? .inside : depth < 1 ? .near : depth < 2 ? .mid : .far
    }

    static func rounded(_ value: Double?) -> Double? { value.map { ($0 * 100).rounded() / 100 } }

    /// Seconds into the session, rounded as in the export.
    public static func seconds(minute: Double) -> Double { (minute * 60_000).rounded() / 1000 }

    /// `strokes`: of one kind. A kind counts only when nearly all of it that is due is scored: whoever scores only a few strokes picks the misses.
    public static func isScored(_ strokes: [AdviceStroke]) -> Bool {
        Double(strokes.filter { $0.outcome != nil }.count) >= TennisConfig.adviceScored * Double(strokes.filter(\.isDue).count)
    }

    public static func next(_ report: LostReport) -> NextPractice {
        guard report.isFound, let cell = report.top else { return report.grade == .few ? .record : .keep }
        switch cell.scope {
        case .kind: return .attempt(.margin, cell)
        case .way: return .attempt(.otherWay, cell)
        case .zone(.inside): return .attempt(.early, cell)
        case .zone(.near): return .attempt(.back, cell)
        case .zone(.mid), .zone(.far): return .attempt(.closer, cell)
        }
    }

    /// Up to three strokes: each reason gives one, in this order, then round again.
    public static func review(_ session: [AdviceStroke], _ report: LostReport) -> [(id: String, reason: ReviewReason)] {
        let seen = Array(session.filter(\.canWatch).reversed())
        let missed = seen.filter { $0.isMiss == true }
        let isUnscored = session.allSatisfy { $0.isMiss == nil }
        let cell = report.isFound ? report.top : nil
        func isThere(_ stroke: AdviceStroke) -> Bool { cell?.holds(stroke) == true }

        let marked = seen.filter(\.isMarked)
        var queues: [ReviewReason: [AdviceStroke]] = [
            .marked: marked.filter { $0.isMiss == true } + marked.filter { $0.isMiss != true },
            .lost: missed.filter(isThere),
            .odd: (isUnscored ? seen : missed).filter { $0.way == .odd && [.forehand, .backhand].contains($0.kind) },
            .running: missed.filter { ($0.speed ?? 0) >= TennisConfig.runningFrom }.sorted { ($0.speed ?? 0, $0.t) > ($1.speed ?? 0, $1.t) },
            .miss: missed,
        ]
        var found: [(id: String, reason: ReviewReason)] = []
        var hasMore = true
        while hasMore, found.count < TennisConfig.adviceReview {
            hasMore = false
            for reason in ReviewReason.allCases where found.count < TennisConfig.adviceReview && !(reason == .miss && hasMore) {
                guard let stroke = queues[reason]?.first(where: { stroke in !found.contains { $0.id == stroke.id } }) else { continue }
                found.append((stroke.id, reason))
                hasMore = true
                guard reason == .lost else { continue }
                // One that went in from the same place, the nearest in time: two strokes side by side show what differs. Only once.
                let landed = seen.filter { $0.isMiss == false && isThere($0) }.min { (abs($0.t - stroke.t), $0.t) < (abs($1.t - stroke.t), $1.t) }
                queues[.pair] = found.contains { $0.reason == .pair } ? [] : landed.map { [$0] }
            }
        }
        return found
    }

    /// How many went in, a kind at a time and never together; the kind with the most results leads.
    public static func rates(_ session: [AdviceStroke]) -> [KindRate] {
        let rates = TennisConfig.modelClasses.filter { $0 != .none }.compactMap { kind -> KindRate? in
            let own = session.filter { $0.kind == kind }
            let known = own.compactMap(\.isMiss)
            guard !known.isEmpty else { return nil }
            let landed = known.filter { !$0 }.count
            let isEnough = known.count >= TennisConfig.adviceMinStrokes && isScored(own)
            return KindRate(kind: kind, strokes: own.count, known: known.count, landed: landed, share: isEnough ? Double(landed) / Double(known.count) : nil)
        }
        // By place as well, so that kinds with as many results keep their order.
        return rates.enumerated().sorted { ($1.element.known, $0.offset) < ($0.element.known, $1.offset) }.map(\.element)
    }
}
