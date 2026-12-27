import Foundation
import TennisCore

/// Strokes of every kind in the last four stretches of seven days, newest first.
struct WeeklyLoad: Equatable, Sendable {
    /// A rule of thumb, not a medical limit.
    static let jump = 1.5
    static let weeks = 4

    var counts: [Int]
    /// Average of the earlier weeks since the first session; `nil` with fewer than two of them.
    var usual: Double?

    /// Counting back from now, not by calendar week: half a week would look like rest.
    init(_ sessions: [(date: Date, strokes: Int)], now: Date) {
        let week = 7 * 86_400.0
        counts = (0..<Self.weeks).map { index in
            sessions.filter { session in
                let age = now.timeIntervalSince(session.date) / week
                return age >= Double(index) && age < Double(index + 1)
            }.reduce(0) { $0 + $1.strokes }
        }
        let first = sessions.filter { $0.strokes > 0 }.map(\.date).min() ?? now
        let known = min(Self.weeks, Int((now.timeIntervalSince(first) / week).rounded(.up)))
        guard known >= 3 else { return }
        usual = Double(counts[1..<known].reduce(0, +)) / Double(known - 1)
    }

    var isJump: Bool { usual.map { $0 > 0 && Double(counts[0]) > Self.jump * $0 } ?? false }

    init(_ sessions: [SessionRows], now: Date = Date()) {
        self.init(sessions.compactMap { session in session.info.startedDate.map { ($0, session.rows.count) } }, now: now)
    }

    static func title(_ index: Int) -> String { index == 0 ? "7 ngày qua" : "\(index) tuần trước đó" }

    var note: String? {
        guard isJump, let usual else { return nil }
        return "7 ngày qua bạn đánh \(counts[0]) cú, các tuần trước trung bình \(Format.number(usual)). Tăng nhanh thì nên nghỉ xen kẽ. Đây là mẹo chung, không phải lời khuyên y khoa."
    }

    static let pain = "Đau khuỷu tay, cổ tay hay vai: hãy dừng và gặp bác sĩ hoặc chuyên gia vật lý trị liệu."
}
