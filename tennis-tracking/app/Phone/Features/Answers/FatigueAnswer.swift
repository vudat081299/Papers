import Foundation
import TennisCore

/// BQ5. The library picks the drill with the most usable sessions: another drill late in a session would look like tiredness.
struct FatigueAnswer: Answer, Equatable {
    static let minSessions = TennisConfig.fatigueMinSessions

    let question = "Cuối buổi tôi có hỏng nhiều hơn không?"
    let state: AnswerState
    let headline: String
    let note: String?
    let cautions: [String]
    let goals: [AnswerGoal]
    let detail: String

    init(_ sessions: [SessionRows]) {
        let report = MissAnalysis.fatigue(sessions: sessions.map { (info: $0.info, rows: $0.rows) })
        let same = report.drill == nil ? [] : sessions.filter { $0.drill == report.drill }
        self.init(report, unverified: SessionRows.unverified(same, used: report.sessions))
    }

    init(_ report: FatigueReport, unverified: Int) {
        guard let drill = report.drill else {
            state = .waiting
            headline = "Chưa đủ buổi"
            note = "Đặt tên bài tập cho các buổi. App chỉ so những buổi tập cùng một bài."
            (cautions, goals) = ([], [])
            detail = "Hãy đặt tên bài tập cho các buổi. App chỉ so những buổi tập cùng một bài, vì đổi bài thì tỷ lệ hỏng cũng đổi."
            return
        }
        let method: String
        let size = "\(report.n) cú thuận tay trong \(report.sessions) buổi tập “\(drill)”"
        switch report.verdict {
        case .moreMisses, .fewerMisses:
            state = .found
            headline = report.verdict == .moreMisses ? "Có, càng về cuối càng hỏng" : "Không, càng về cuối càng ít hỏng"
            note = "Từ \(size)."
            method = "Đã tính ở cùng độ sâu, tốc độ vung và mức chạy, trên \(size)."
        case .noDifferenceSeen:
            state = .noDifference
            headline = "Chưa thấy khác biệt"
            note = "Đã xem \(size). Khác biệt nhỏ thì chừng này cú chưa thấy được."
            method = "Tính trên \(size), chưa thấy cuối buổi hỏng nhiều hay ít hơn đầu buổi."
        case .tooManyUnsure:
            state = .unclear
            headline = "Chưa rõ"
            note = "Bài “\(drill)” có quá \(Format.percent(TennisConfig.missMaxUnsure)) số cú ghi “Không rõ”, kết quả dễ lệch."
            method = "Bạn ghi “Không rõ” cho hơn \(Format.percent(TennisConfig.missMaxUnsure)) số cú thuận tay của bài “\(drill)”, nên app không kết luận. Hiện có \(size) dùng được."
        case .notEnough:
            state = .waiting
            headline = "Chưa đủ buổi"
            note = Self.need(report, drill: drill)
            method = "Mới có \(size) dùng được. Cần ít nhất \(Self.minSessions) buổi cùng bài, có cả lúc chạy lẫn lúc đứng."
        }
        cautions = state == .waiting ? [] : ["Chỉ đúng khi cả buổi tập một bài: đổi bài giữa buổi sẽ làm sai câu này."]
        goals = state == .waiting ? [] : AnswerGoal.next(report.nextLook, available: report.available)
        detail = Self.paragraphs([
            method,
            state == .found ? "Đây là hai điều đi cùng nhau. Mệt chỉ là một cách giải thích: bóng, nắng, bạn tập cũng đổi dần trong buổi." : "",
            SessionRows.nextLookNote(report.nextLook, available: report.available) + SessionRows.unfinishedNote(report.unfinished),
            SessionRows.unverifiedNote(unverified),
        ])
    }

    private static func need(_ report: FatigueReport, drill: String) -> String {
        if report.sessions < minSessions {
            return "Cần \(minSessions) buổi cùng một bài đã ghi kết quả. Bài “\(drill)” có \(report.sessions)."
        }
        guard let next = report.nextLook else { return "Bài “\(drill)” cần có cả cú vào lẫn cú hỏng, lúc chạy lẫn lúc đứng." }
        return "Cần \(next) cú thuận tay của bài “\(drill)”, đang có \(report.available)."
    }
}
