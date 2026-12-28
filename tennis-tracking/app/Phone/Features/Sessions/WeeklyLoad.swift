import Foundation
import TennisCore

/// Strokes of every kind in the last four stretches of seven days, newest first.
struct WeeklyLoad: Equatable, Sendable {
    /// A rule of thumb, not a medical limit.
    static let jump = 1.5
    static let weeks = 4

    /// The strokes of each session, week by week, in the order the sessions were given.
    let sessions: [[Int]]
    var counts: [Int] { sessions.map { $0.reduce(0, +) } }
    /// Average of the earlier weeks that lie wholly after the first session; `nil` with fewer than two of them.
    var usual: Double?
    /// Average session of those weeks. Even a steady rhythm puts one session more in some weeks than in others.
    private var oneSession = 0.0
    /// Whole weeks since the first session.
    private var known = 0

    /// Counting back from now, not by calendar week: half a week would look like rest.
    init(_ sessions: [(date: Date, strokes: Int)], now: Date) {
        let week = 7 * 86_400.0
        let byWeek = (0..<Self.weeks).map { index in
            sessions.filter { session in
                let age = now.timeIntervalSince(session.date) / week
                return session.strokes > 0 && age >= Double(index) && age < Double(index + 1)
            }.map(\.strokes)
        }
        self.sessions = byWeek
        let first = sessions.filter { $0.strokes > 0 }.map(\.date).min() ?? now
        // A week the player started in the middle of would make the habit look smaller than it is.
        known = min(Self.weeks, Int(now.timeIntervalSince(first) / week))
        guard known >= 3 else { return }
        let earlier = byWeek[1..<known].flatMap { $0 }
        usual = Double(earlier.reduce(0, +)) / Double(known - 1)
        oneSession = Double(earlier.reduce(0, +)) / Double(max(1, earlier.count))
    }

    /// The player started somewhere in this week, so it takes no part in the average.
    func isPartial(_ week: Int) -> Bool { usual != nil && week >= known && counts[week] > 0 }
    var hasPartial: Bool { counts.indices.contains(where: isPartial) }

    var isJump: Bool { usual.map { $0 > 0 && Double(counts[0]) - oneSession > Self.jump * $0 } ?? false }

    init(_ sessions: [SessionRows], now: Date = Date()) {
        self.init(sessions.compactMap { session in session.info.startedDate.map { ($0, session.rows.count) } }, now: now)
    }

    static func title(_ index: Int) -> String { index == 0 ? "7 ngày qua" : "\(index) tuần trước" }

    var note: String? {
        guard isJump, let usual else { return nil }
        return "7 ngày qua bạn đánh \(counts[0]) cú, các tuần trước trung bình \(Format.number(usual)). Tăng nhanh thì nên nghỉ xen kẽ. Đây là mẹo chung, không phải lời khuyên y khoa."
    }

    var isEmpty: Bool { counts.allSatisfy { $0 == 0 } }

    static let pain = "Đau khuỷu tay, cổ tay hay vai: hãy dừng và gặp bác sĩ hoặc chuyên gia vật lý trị liệu."
}
