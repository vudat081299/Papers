import Foundation
import TennisCore

extension PlayerQuestion {
    /// BQ6 for the newest session. `sessions`: oldest first.
    static func lastSession(_ sessions: [SessionRows]) -> PlayerQuestion {
        let last = sessions.last
        return lastSession(day: last?.info.startedDate.map(Format.shortDay) ?? "gần nhất",
                           last.map { SessionComparison.make(current: $0.info.sessionID, sessions: sessions) } ?? [])
    }

    /// `comparisons` is empty when the session has no named drill.
    static func lastSession(day: String, _ comparisons: [SessionComparison]) -> PlayerQuestion {
        let explanation = [
            "Mỗi chấm là một buổi cùng bài tập, chấm to là buổi \(day). Dải màu là khoảng hay gặp của bạn.",
            "Cần \(TennisConfig.unusualMinHistory) buổi trước cùng bài, mỗi buổi từ \(TennisConfig.unusualMinStrokes) cú. Đổi bài thì con số cũng đổi, nên app chỉ so buổi cùng bài.",
        ]
        let page = Page(figures: comparisons.map(figure), explanation: explanation)
        // What stands out comes first, then what can be compared at all.
        guard let shown = comparisons.first(where: \.isUnusual) ?? comparisons.first(where: { $0.verdict == .usual }), let current = shown.current, let usual = shown.usual else {
            return PlayerQuestion(.lastSession, answer: "Chưa so được", scope: need(comparisons, day: day), isWaiting: true, progress: progress(comparisons), page: page)
        }
        let band = "\(shown.metric.text(current.value)), hay gặp \(shown.metric.text(usual.lowerBound)) đến \(shown.metric.text(usual.upperBound))"
        return PlayerQuestion(.lastSession, answer: shown.isUnusual ? shown.surprise : "Chưa thấy khác thường",
                              scope: "Buổi \(day), \(shown.metric.title.lowercased()) \(band)", page: page)
    }

    private static func figure(_ comparison: SessionComparison) -> Figure {
        let values = (comparison.earlier.suffix(12) + [comparison.current].compactMap { $0 }).map(\.value)
        return Figure(title: comparison.metric.title, remark: comparison.sentence,
                      picture: .sessions(values, usual: comparison.current == nil ? nil : comparison.usual, metric: comparison.metric))
    }

    private static func progress(_ comparisons: [SessionComparison]) -> AnswerGoal? {
        comparisons.first { $0.current != nil }.map { AnswerGoal(title: "Số buổi", done: $0.earlier.count, goal: TennisConfig.unusualMinHistory, unit: "buổi") }
    }

    private static func need(_ comparisons: [SessionComparison], day: String) -> String {
        guard let first = comparisons.first(where: { $0.current != nil }) else {
            return comparisons.isEmpty ? "Đặt tên bài tập cho buổi \(day). App chỉ so các buổi cùng một bài."
                : "Buổi \(day) chưa đủ \(TennisConfig.unusualMinStrokes) cú cùng loại đã chấm hoặc đo được."
        }
        return "Mới có \(first.earlier.count) trên \(TennisConfig.unusualMinHistory) buổi trước cùng bài để so."
    }
}

private extension SessionComparison {
    var isUnusual: Bool { verdict == .high || verdict == .low }

    var surprise: String {
        let isHigh = verdict == .high
        let kind = metric.kind.title.lowercased()
        return metric.isRate ? "\(metric.kind.title) vào sân \(isHigh ? "nhiều" : "ít") hơn hay gặp" : "Vung \(kind) \(isHigh ? "nhanh" : "chậm") hơn hay gặp"
    }
}
