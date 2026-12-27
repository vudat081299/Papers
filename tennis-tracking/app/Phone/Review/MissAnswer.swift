import Foundation
import TennisCore

/// Words for the miss analysis. No estimate is shown unless the statistics allow a conclusion.
struct MissAnswer: Equatable, Sendable {
    var headline: String
    var detail: String
    var isConclusive: Bool

    init(_ sessions: [SessionRows]) {
        self.init(MissAnalysis.run(sessions.flatMap(\.rows)), unverified: sessions.filter { $0.isUnverified && $0.countsForMisses }.count)
    }

    init(_ report: MissReport, unverified: Int) {
        let size = "\(report.n) cú trong \(report.sessions) buổi (\(report.runningCount) cú lúc đang chạy, \(report.standingCount) cú lúc đã đứng lại)"
        isConclusive = report.verdict == .moreMisses || report.verdict == .fewerMisses
        switch report.verdict {
        case .tooManyUnsure:
            headline = "Chưa rõ"
            detail = "Bạn ghi “Không rõ” cho \(report.unsureCount) trên \(report.recordedCount) cú thuận tay. Trên \(Format.percent(TennisConfig.missMaxUnsure)) thì kết quả dễ lệch, nên app không kết luận."
        case .notEnough:
            headline = "Chưa rõ"
            detail = "Mới có \(size). Cần ít nhất \(TennisConfig.missMinTotal) cú, mỗi nhóm từ \(TennisConfig.missMinGroup) cú, và có cả cú vào lẫn cú hỏng."
        case .noDifferenceSeen:
            headline = "Chưa thấy khác biệt"
            detail = "Tính trên \(size), chưa thấy lúc chạy hỏng nhiều hay ít hơn lúc đứng. Có thể có khác biệt nhỏ mà chừng này cú chưa thấy được."
        case .moreMisses, .fewerMisses:
            headline = report.verdict == .moreMisses ? "Bạn hỏng nhiều hơn khi đang chạy" : "Bạn hỏng ít hơn khi đang chạy"
            if let running = report.runningRate, let standing = report.standingRate {
                detail = "Khi đang chạy, bạn hỏng khoảng \(Format.percent(running)) số cú; khi đã đứng lại, \(Format.percent(standing)). Đã tính ở cùng độ sâu và tốc độ vung, trên \(size)."
            } else {
                detail = "Tính trên \(size)."
            }
        }
        if report.droppedSessions > 0 {
            detail += " Bỏ \(report.droppedSessions) buổi chỉ có cú lúc chạy hoặc chỉ có cú lúc đứng, vì ở đó không so được."
        }
        detail += SessionRows.unverifiedNote(unverified)
    }
}

/// BQ8: one suggestion, only from a clear answer.
struct PracticeSuggestion: Equatable, Sendable {
    var title: String
    var detail: String

    init?(_ report: MissReport) {
        guard report.verdict == .moreMisses, let saved = report.saved else { return nil }
        title = "Tập dừng lại trước khi đánh"
        detail = "Cộng lại trên \(report.runningCount) cú thuận tay lúc đang chạy, nếu bạn đứng lại rồi mới đánh thì ước tính bớt được khoảng \(Format.number(saved)) cú hỏng. Hãy thử xen kẽ cách cũ và cách mới để biết có tác dụng không."
    }
}

/// BQ5. The library picks the drill with the most usable sessions: another drill late in a session would look like tiredness.
struct FatigueAnswer: Equatable, Sendable {
    var headline: String
    var detail: String
    var isConclusive: Bool

    init(_ sessions: [SessionRows]) {
        let report = MissAnalysis.fatigue(sessions: sessions.map { (info: $0.info, rows: $0.rows) })
        let used = sessions.filter { session in
            session.isUnverified && session.countsForMisses
                && session.info.drill?.trimmingCharacters(in: .whitespacesAndNewlines) == report.drill
        }
        self.init(report, unverified: report.drill == nil ? 0 : used.count)
    }

    init(_ report: FatigueReport, unverified: Int) {
        isConclusive = report.verdict == .moreMisses || report.verdict == .fewerMisses
        guard let drill = report.drill else {
            headline = "Chưa rõ"
            detail = "Hãy đặt tên bài tập cho các buổi. App chỉ so những buổi tập cùng một bài, vì đổi bài thì tỷ lệ hỏng cũng đổi."
            return
        }
        let size = "\(report.n) cú thuận tay trong \(report.sessions) buổi tập “\(drill)”"
        switch report.verdict {
        case .moreMisses:
            headline = "Có, càng về cuối càng hỏng nhiều hơn"
            detail = "Đã tính ở cùng độ sâu, tốc độ vung và mức chạy, trên \(size)."
        case .fewerMisses:
            headline = "Không, càng về cuối càng ít hỏng"
            detail = "Đã tính ở cùng độ sâu, tốc độ vung và mức chạy, trên \(size)."
        case .noDifferenceSeen:
            headline = "Chưa thấy khác biệt"
            detail = "Tính trên \(size), chưa thấy cuối buổi hỏng nhiều hay ít hơn đầu buổi. Có thể có khác biệt nhỏ mà chừng này cú chưa thấy được."
        case .tooManyUnsure:
            headline = "Chưa rõ"
            detail = "Bạn ghi “Không rõ” cho hơn \(Format.percent(TennisConfig.missMaxUnsure)) số cú thuận tay của bài “\(drill)”, nên app không kết luận. Hiện có \(size) dùng được."
        case .notEnough:
            headline = "Chưa rõ"
            detail = "Mới có \(size) dùng được. Cần ít nhất \(TennisConfig.fatigueMinSessions) buổi cùng bài và \(TennisConfig.missMinTotal) cú, có cả lúc chạy lẫn lúc đứng."
        }
        detail += SessionRows.unverifiedNote(unverified)
    }
}
