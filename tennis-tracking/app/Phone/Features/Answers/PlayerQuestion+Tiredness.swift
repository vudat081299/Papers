import Foundation
import TennisCore

extension PlayerQuestion {
    /// Only long sessions of one drill are compared: another drill late in a session would look like tiredness.
    static func tiredness(_ report: TiredReport) -> PlayerQuestion {
        report.grade == .few ? tooEarly(report) : known(report)
    }

    private static let rule = "App lấy bài có nhiều buổi dài từ \(Int(TennisConfig.tiredSpanS / 60)) phút nhất, xem ba dấu hiệu theo thời gian trong từng buổi rồi gộp lại: hỏng nhiều hơn, vung nhẹ đi khi đánh cùng một kiểu, bỏ kiểu quen."

    private static func known(_ report: TiredReport) -> PlayerQuestion {
        let change = report.change, isWorse = report.isWorse
        let isSeen = report.isFound
        let headline: String, size: String
        switch report.sign {
        case .turn: (headline, size) = ("Càng về cuối càng vung nhẹ", "cùng một kiểu cú vung \(isWorse ? "nhẹ đi" : "mạnh lên") " + ChangeWords.size(change, unit: "%", isLog: true))
        case .main: (headline, size) = ("Càng về cuối càng bỏ kiểu quen", "kiểu quen \(isWorse ? "bớt" : "thêm") " + ChangeWords.size(change, unit: " điểm phần trăm"))
        default: (headline, size) = ("Càng về cuối càng hỏng", "phần cú hỏng \(isWorse ? "tăng" : "giảm") " + ChangeWords.size(change, unit: " điểm phần trăm"))
        }
        let scope = "\(Format.count(change.strokes)) cú, \(change.sessions) buổi bài “\(report.drill ?? "")”. Chỉ đúng khi cả buổi tập một bài."
        return PlayerQuestion(.tiredness, answer: isSeen ? ChangeWords.headline(report.grade, headline) : "Chưa thấy đuối về cuối buổi", scope: scope,
                              page: Page(figures: milestones(report), explanation: [
                                  rule,
                                  "Cứ thêm 10 phút thì \(size)" + (isSeen ? "." : ", chưa đủ chắc để nói là có khác. " + ChangeWords.small),
                                  isSeen ? report.from.map { "Từ phút \($0) đã khác hẳn 10 phút đầu." } ?? "" : "",
                                  isSeen ? ChangeWords.mixed(report.mixed) : "",
                                  "Đổi bài giữa buổi sẽ làm sai câu này. Bóng, nắng, bạn tập cũng đổi dần trong buổi, nên mệt chỉ là một cách giải thích.",
                                  ChangeWords.basis(change),
                              ].paragraphs))
    }

    private static func milestones(_ report: TiredReport) -> [Figure] {
        guard let look = report.look.map({ Milestones($0, until: report.until) }) else { return [] }
        return [Figure(title: "Các lần tính", remark: look.remark, picture: .milestones(look))]
    }

    // MARK: Too early

    private static func tooEarly(_ report: TiredReport) -> PlayerQuestion {
        let needed = TennisConfig.tiredSessions, minutes = Int(TennisConfig.tiredSpanS / 60)
        let sessions = AnswerGoal(title: "Số buổi dài", done: report.sessions, goal: needed, unit: "buổi")
        let strokes = report.look.map { AnswerGoal(title: "Cú thuận, trái", done: $0.have, goal: TennisConfig.adviceLook) }
        let answer: String, scope: String
        switch report.missing {
        case .drill:
            (answer, scope) = ("Chưa đủ buổi", "Đặt tên bài tập cho các buổi. App chỉ so những buổi tập cùng một bài.")
        case .played:
            (answer, scope) = ("Chưa đủ cú để biết", report.needed > 0 ? "Cần thêm chừng \(report.needed) cú thuận, trái trong các buổi dài của bài “\(report.drill ?? "")”." : "Cần thêm buổi dài cùng bài “\(report.drill ?? "")”.")
        case .scored:
            (answer, scope) = ("Nhiều buổi chấm chưa đủ", "Hãy chấm từ \(Format.percent(TennisConfig.adviceScored)) số cú có hình của mỗi loại trong mỗi buổi.")
        case .results, .sessions:
            (answer, scope) = ("Chưa đủ cú để biết", "Cần từ \(TennisConfig.tiredMinStrokes) cú thuận, trái đã chấm trong các buổi dài của một bài, hoặc đeo Watch ở tay cầm vợt.")
        default:
            (answer, scope) = ("Chưa đủ buổi", "Cần \(needed) buổi cùng một bài, mỗi buổi dài từ \(minutes) phút." + (report.drill.map { " Bài “\($0)” có \(report.sessions)." } ?? ""))
        }
        let goals = [sessions] + (strokes.map { [$0] } ?? [])
        return PlayerQuestion(.tiredness, answer: answer, scope: scope, isWaiting: true, progress: goals.first { !$0.isReached },
                              page: Page(figures: [Figure(title: report.drill.map { "Bài “\($0)”" } ?? "Còn thiếu gì", picture: .goals(goals))], explanation: [
                                  rule,
                                  "Đổi bài thì tỷ lệ hỏng cũng đổi, nên app chỉ so những buổi tập cùng một bài.",
                              ]))
    }
}
