import Foundation
import TennisCore

extension PlayerQuestion {
    /// BQ5. The library picks the drill with the most usable sessions: another drill late in a session would look like tiredness.
    static func tiredness(_ report: FatigueReport, unverified: Int = 0) -> PlayerQuestion {
        let question = "Cuối buổi tôi có hỏng nhiều hơn không?"
        guard let drill = report.drill else {
            return PlayerQuestion(question, answer: "Chưa đủ buổi", scope: "Đặt tên bài tập cho các buổi. App chỉ so những buổi tập cùng một bài.", isWaiting: true,
                                  page: Page(title: "Cuối buổi", explanation: ["Đổi bài thì tỷ lệ hỏng cũng đổi, nên app chỉ so những buổi tập cùng một bài."]))
        }
        let size = "\(Format.count(report.n)) cú, \(report.sessions) buổi bài “\(drill)”. Chỉ đúng khi cả buổi tập một bài."
        let look = Milestones(available: report.available, next: report.nextLook)
        let strokes = report.nextLook.map { AnswerGoal(title: "Cú thuận tay", done: report.available, goal: $0) }

        func result(_ answer: String, _ method: String) -> PlayerQuestion {
            PlayerQuestion(question, answer: answer, scope: size, picture: strokes.map { .goals([$0]) },
                           page: Page(title: "Cuối buổi", figures: [Figure(title: "Lần tính tới", remark: look.remark, picture: .milestones(look))], explanation: [
                               method,
                               "Đổi bài giữa buổi sẽ làm sai câu này. Bóng, nắng, bạn tập cũng đổi dần trong buổi, nên mệt chỉ là một cách giải thích.",
                               SessionRows.unfinishedNote(report.unfinished),
                               SessionRows.unverifiedNote(unverified),
                           ].paragraphs))
        }

        switch report.verdict {
        case .moreMisses: return result("Có, càng về cuối càng hỏng", "Đã tính ở cùng độ sâu, tốc độ vung và mức chạy.")
        case .fewerMisses: return result("Không, càng về cuối càng ít hỏng", "Đã tính ở cùng độ sâu, tốc độ vung và mức chạy.")
        case .noDifferenceSeen: return result("Chưa thấy khác biệt", "Khác biệt nhỏ thì chừng này cú chưa thấy được.")
        case .tooManyUnsure:
            return result("Chưa rõ", "Hơn \(Format.percent(TennisConfig.missMaxUnsure)) số cú thuận tay của bài này được chấm “Không rõ”, kết quả dễ lệch nên app không kết luận.")
        case .notEnough:
            let sessions = AnswerGoal(title: "Số buổi", done: report.sessions, goal: TennisConfig.missMinSessions, unit: "buổi")
            let goals = [sessions] + (strokes.map { [$0] } ?? [])
            return PlayerQuestion(question, answer: "Chưa đủ buổi", scope: need(report, drill: drill), isWaiting: true,
                                  picture: goals.first { !$0.isReached }.map { .goals([$0]) },
                                  page: Page(title: "Cuối buổi", figures: [Figure(title: "Bài “\(drill)”", picture: .goals(goals))], explanation: [
                                      "Cần ít nhất \(TennisConfig.missMinSessions) buổi cùng bài, có cả cú vào lẫn cú hỏng, lúc chạy lẫn lúc đứng.",
                                      SessionRows.unfinishedNote(report.unfinished),
                                  ].paragraphs))
        }
    }

    private static func need(_ report: FatigueReport, drill: String) -> String {
        if report.sessions < TennisConfig.missMinSessions {
            return "Cần \(TennisConfig.missMinSessions) buổi cùng một bài đã chấm. Bài “\(drill)” có \(report.sessions)."
        }
        guard let next = report.nextLook else { return "Bài “\(drill)” cần có cả cú vào lẫn cú hỏng, lúc chạy lẫn lúc đứng." }
        return "Cần \(next) cú thuận tay của bài “\(drill)”, đang có \(report.available)."
    }
}
