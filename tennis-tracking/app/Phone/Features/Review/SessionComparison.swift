import Foundation
import TennisCore

/// One number per session, compared with the player's own earlier sessions (BQ6).
struct SessionComparison: Identifiable, Sendable {
    enum Metric: String, CaseIterable, Sendable {
        case inRate, forehandSwing, backhandSwing

        var title: String {
            switch self {
            case .inRate: return "Tỷ lệ vào sân, thuận tay"
            case .forehandSwing: return "Tốc độ vung thuận tay"
            case .backhandSwing: return "Tốc độ vung trái tay"
            }
        }

        fileprivate var kind: StrokeKind? {
            switch self {
            case .inRate: return nil
            case .forehandSwing: return .forehand
            case .backhandSwing: return .backhand
            }
        }

        func text(_ value: Double) -> String { self == .inRate ? Format.percent(value) : Format.swing(value) }
    }

    struct Entry: Identifiable, Sendable {
        var sessionID: String
        var date: Date
        var value: Double
        var count: Int
        var id: String { sessionID }
    }

    var metric: Metric
    /// When this session was played, known even without a number.
    var date: Date
    /// `nil` when this session has too few strokes for the number.
    var current: Entry?
    var earlier: [Entry]
    var verdict: UnusualVerdict
    /// Numbers that would not be unusual for this session.
    var usual: ClosedRange<Double>?
    var id: String { metric.rawValue }

    /// Only sessions of the same drill: another drill changes the numbers by itself. A session without a name has nothing to
    /// compare with, so the result is empty. No swing metrics when the Watch was not on the racket hand, and none taken from such earlier sessions.
    static func make(current id: String, sessions: [SessionRows]) -> [SessionComparison] {
        guard let now = sessions.first(where: { $0.info.sessionID == id }), let start = now.info.startedDate, let drill = now.drill else { return [] }
        let before = sessions
            .filter { $0.info.sessionID != id && $0.drill == drill && ($0.info.startedDate ?? .distantFuture) < start }
            .sorted { $0.info.startedAt < $1.info.startedAt }
        return Metric.allCases.compactMap { metric in
            if let kind = metric.kind {
                guard now.info.measuresSwing else { return nil }
                return swing(metric, kind, now, before.filter(\.info.measuresSwing))
            }
            return rate(now, before)
        }
    }

    private static func rate(_ now: SessionRows, _ before: [SessionRows]) -> SessionComparison {
        func share(_ session: SessionRows) -> (value: Double, n: Int)? {
            let known = session.rows.filter { $0.kind == .forehand }.compactMap { $0.outcome?.isMiss }
            guard known.count >= TennisConfig.unusualMinStrokes else { return nil }
            return (Double(known.filter { !$0 }.count) / Double(known.count), known.count)
        }
        let pairs = before.compactMap { session in share(session).map { (session, $0) } }
        var result = SessionComparison(metric: .inRate, date: now.info.startedDate ?? .distantPast, earlier: pairs.map { entry($0.0, $0.1.value, $0.1.n) }, verdict: .notEnough)
        guard let own = share(now) else { return result }
        result.current = entry(now, own.value, own.n)
        result.verdict = SessionSummary.unusualRate(own, earlier: pairs.map(\.1))
        result.usual = SessionSummary.usualRateRange(n: own.n, earlier: pairs.map(\.1)).map { $0.low...$0.high }
        return result
    }

    private static func swing(_ metric: Metric, _ kind: StrokeKind, _ now: SessionRows, _ before: [SessionRows]) -> SessionComparison {
        func spread(_ session: SessionRows) -> SwingSpread? { SessionSummary.swing(session.rows.filter { $0.kind == kind }) }
        let pairs = before.compactMap { session in spread(session).map { (session, $0) } }
        var result = SessionComparison(metric: metric, date: now.info.startedDate ?? .distantPast, earlier: pairs.map { entry($0.0, $0.1.median, $0.1.n) }, verdict: .notEnough)
        guard let own = spread(now) else { return result }
        result.current = entry(now, own.median, own.n)
        result.verdict = SessionSummary.unusualSwing(own, earlier: pairs.map(\.1))
        result.usual = SessionSummary.usualSwingRange(own, earlier: pairs.map(\.1)).map { $0.low...$0.high }
        return result
    }

    private static func entry(_ session: SessionRows, _ value: Double, _ count: Int) -> Entry {
        Entry(sessionID: session.info.sessionID, date: session.info.startedDate ?? .distantPast, value: value, count: count)
    }

    /// The middle one of the earlier sessions.
    var middle: Double? {
        let sorted = earlier.map(\.value).sorted()
        guard !sorted.isEmpty else { return nil }
        let half = sorted.count / 2
        return sorted.count % 2 == 1 ? sorted[half] : (sorted[half - 1] + sorted[half]) / 2
    }

    /// One line next to the picture; `sentence` has the numbers behind it.
    var headline: String {
        guard let current else { return "Buổi này chưa đủ \(TennisConfig.unusualMinStrokes) cú" }
        let own = "Buổi này \(metric.text(current.value)) trên \(current.count) cú"
        switch verdict {
        case .high: return "\(own), cao hơn thường gặp"
        case .low: return "\(own), thấp hơn thường gặp"
        case .notEnough: return "\(own), mới có \(earlier.count)/\(TennisConfig.unusualMinHistory) buổi trước để so"
        default: return "\(own), chưa thấy khác thường"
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
