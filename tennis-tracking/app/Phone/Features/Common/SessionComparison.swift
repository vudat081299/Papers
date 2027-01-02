import Foundation
import TennisCore

/// One number per session, compared with the player's own earlier sessions (BQ6).
struct SessionComparison: Identifiable, Sendable {
    enum Metric: Hashable, Sendable {
        /// Balls in.
        case rate(StrokeKind)
        /// The middle swing speed.
        case swing(StrokeKind)

        var kind: StrokeKind { switch self { case .rate(let kind), .swing(let kind): return kind } }
        var isRate: Bool { if case .rate = self { return true } else { return false } }
        var title: String { isRate ? "\(kind.title) vào sân" : "Tốc độ vung \(kind.title.lowercased())" }
        func text(_ value: Double) -> String { isRate ? Format.percent(value) : Format.swing(value) }
    }

    struct Entry: Identifiable, Sendable {
        var sessionID: String
        var date: Date
        var value: Double
        var count: Int
        var id: String { sessionID }
    }

    var metric: Metric
    /// `nil` when this session has too few strokes for the number.
    var current: Entry?
    var earlier: [Entry]
    var verdict: UnusualVerdict
    /// Numbers that would not be unusual for this session.
    var usual: ClosedRange<Double>?
    var id: Metric { metric }

    /// Only sessions of the same drill with the racket in the same hand: anything else changes the numbers by itself. A session without a name has nothing to
    /// compare with, so the result is empty. No swing metrics when the Watch was not on the racket hand, and none taken from such earlier sessions.
    static func make(current id: String, sessions: [SessionRows]) -> [SessionComparison] {
        guard let now = sessions.first(where: { $0.info.sessionID == id }), now.drill != nil else { return [] }
        let rates = now.rates
        let kinds = rates.filter { $0.share != nil }.map(\.kind)
        // Without any the page says what is missing, about the kind that is nearest to it.
        let metrics: [Metric] = (kinds.isEmpty ? [rates.first?.kind ?? .forehand] : kinds).map { .rate($0) }
            + (now.info.measuresSwing ? [.swing(.forehand), .swing(.backhand)] : [])
        return metrics.map { make($0, now, sessions) }
    }

    /// One number. Nothing is earlier when the drill has no name.
    static func make(_ metric: Metric, _ now: SessionRows, _ sessions: [SessionRows]) -> SessionComparison {
        let before = sessions.filter { session in
            guard let drill = now.drill, let start = now.info.startedDate, let date = session.info.startedDate else { return false }
            return session.info.sessionID != now.info.sessionID && session.drill == drill && session.info.racketHand == now.info.racketHand && date < start
        }.sorted { $0.info.startedAt < $1.info.startedAt }
        return metric.isRate ? rate(metric, now, before) : swing(metric, now, before.filter(\.info.measuresSwing))
    }

    private static func rate(_ metric: Metric, _ now: SessionRows, _ before: [SessionRows]) -> SessionComparison {
        func share(_ session: SessionRows) -> (value: Double, n: Int)? {
            session.rates.first { $0.kind == metric.kind }.flatMap { rate in rate.share.map { ($0, rate.known) } }
        }
        let pairs = before.compactMap { session in share(session).map { (session, $0) } }
        var result = SessionComparison(metric: metric, earlier: pairs.map { entry($0.0, $0.1.value, $0.1.n) }, verdict: .notEnough)
        guard let own = share(now) else { return result }
        result.current = entry(now, own.value, own.n)
        result.verdict = SessionSummary.unusualRate(own, earlier: pairs.map(\.1))
        result.usual = SessionSummary.usualRateRange(n: own.n, earlier: pairs.map(\.1)).map { $0.low...$0.high }
        return result
    }

    private static func swing(_ metric: Metric, _ now: SessionRows, _ before: [SessionRows]) -> SessionComparison {
        func spread(_ session: SessionRows) -> SwingSpread? { SessionSummary.swing(session.rows.filter { $0.kind == metric.kind }) }
        let pairs = before.compactMap { session in spread(session).map { (session, $0) } }
        var result = SessionComparison(metric: metric, earlier: pairs.map { entry($0.0, $0.1.median, $0.1.n) }, verdict: .notEnough)
        guard now.info.measuresSwing, let own = spread(now) else { return result }
        result.current = entry(now, own.median, own.n)
        result.verdict = SessionSummary.unusualSwing(own, earlier: pairs.map(\.1))
        result.usual = SessionSummary.usualSwingRange(own, earlier: pairs.map(\.1)).map { $0.low...$0.high }
        return result
    }

    private static func entry(_ session: SessionRows, _ value: Double, _ count: Int) -> Entry {
        Entry(sessionID: session.info.sessionID, date: session.info.startedDate ?? .distantPast, value: value, count: count)
    }

    /// One line next to the picture; `sentence` has the numbers behind it.
    var headline: String {
        guard let current else { return "Buổi này chưa đủ \(TennisConfig.unusualMinStrokes) cú" }
        let own = "\(current.count) cú"
        let others = "\(earlier.count) buổi cùng bài"
        switch verdict {
        case .high: return "\(own), cao hơn thường gặp so với \(others)"
        case .low: return "\(own), thấp hơn thường gặp so với \(others)"
        case .notEnough: return "\(own), mới có \(earlier.count)/\(TennisConfig.unusualMinHistory) buổi trước để so"
        default: return "\(own), chưa thấy khác thường so với \(others)"
        }
    }

    var sentence: String {
        guard let current else { return "Chưa rõ: buổi này chưa đủ \(TennisConfig.unusualMinStrokes) cú để tính." }
        let own = "\(metric.text(current.value)) trên \(current.count) cú"
        guard let usual, verdict != .notEnough else {
            return "\(own). Chưa rõ có khác thường không: cần \(TennisConfig.unusualMinHistory) buổi trước cùng bài và đủ cú, hiện có \(earlier.count)."
        }
        let band = "\(metric.text(usual.lowerBound)) đến \(metric.text(usual.upperBound))"
        switch verdict {
        case .high: return "\(own), cao hơn khoảng thường gặp của bạn (\(band))."
        case .low: return "\(own), thấp hơn khoảng thường gặp của bạn (\(band))."
        default: return "\(own), chưa thấy khác các buổi trước cùng bài (thường gặp \(band))."
        }
    }
}
