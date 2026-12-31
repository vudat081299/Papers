import TennisCore

/// Where the player loses the most balls, in words.
struct LostAnswer: Equatable, Sendable {
    enum State: Equatable, Sendable {
        case waiting(AnswerGoal)
        case found(LostReport.Cell)
        /// Nothing stands out, or there is nothing to compare with.
        case nothing(strokes: Int, misses: Int)
    }

    static let question = "Tôi mất nhiều bóng nhất ở đâu?"

    let state: State
    let headline: String
    let scope: String

    init(_ report: LostReport) {
        let size = "\(Format.count(report.strokes)) cú"
        if report.isFound, let cell = report.top {
            state = .found(cell)
            headline = cell.title
            scope = "Đã so \(size), \(report.sessions) buổi." + (report.grade == .hint ? " Mới là dấu hiệu." : "") + " Đi cùng nhau, chưa chắc cái nào gây ra."
            return
        }
        let goal = 2 * TennisConfig.adviceMinStrokes
        switch report.missing {
        case .results where report.needed > 0, .sessions where report.needed > 0, .strokes where report.needed > 0:
            // One goal for the whole screen: the card below names the same number.
            let enough = TennisConfig.adviceEnough
            state = .waiting(AnswerGoal(title: "Cú rõ kết quả", done: enough - report.needed, goal: enough))
            headline = "Chưa đủ cú để biết"
            scope = "Cần thêm chừng \(Format.count(report.needed)) cú rõ kết quả."
                + (report.missing == .results ? " Chỉ tính loại cú đã chấm từ \(Format.percent(TennisConfig.adviceScored)) số cú có hình trong buổi." : "")
        case .results where report.strokes < goal:
            state = .waiting(AnswerGoal(title: "Cú dùng được", done: report.strokes, goal: goal))
            headline = "Cần thêm \(goal - report.strokes) cú đã chấm"
            scope = "Chỉ tính loại cú đã chấm từ \(Format.percent(TennisConfig.adviceScored)) số cú có hình trong buổi."
        case .sessions:
            let sessions = TennisConfig.askHintSessions
            state = .waiting(AnswerGoal(title: "Số buổi", done: report.sessions, goal: sessions, unit: "buổi"))
            headline = "Cần thêm \(max(1, sessions - report.sessions)) buổi đã chấm"
            scope = "Một hai buổi thì chưa biết là thói quen hay chỉ hôm ấy."
        case .cells:
            state = .nothing(strokes: report.strokes, misses: report.misses)
            headline = "Chưa có gì để so"
            scope = "Cần ít nhất hai nhóm cú, mỗi nhóm \(TennisConfig.adviceMinStrokes) cú: loại cú khác, hoặc chỗ đứng khác."
        case .strokes:
            state = .nothing(strokes: report.strokes, misses: report.misses)
            headline = "Chưa đủ buổi để biết"
            scope = "Đã so \(size). Cần chấm thêm vài buổi nữa."
        default:
            state = .nothing(strokes: report.strokes, misses: report.misses)
            headline = "Chưa thấy chỗ nào hỏng nhiều hơn hẳn"
            scope = "Đã so \(size). Khác biệt nhỏ thì chừng này cú chưa thấy được."
        }
    }

    static let explanation = [
        "App xếp cú thuận, trái, vô-lê thành nhóm: cả một loại cú, loại cú ấy ở một chỗ đứng, loại cú ấy đánh theo một kiểu. Mỗi nhóm được so với các cú còn lại trong cùng buổi, rồi gộp các buổi.",
        "Nhóm được nêu là nhóm làm mất thêm nhiều bóng nhất. Nhóm nổi nhất thường nổi một phần nhờ may rủi, nên app chỉ nói khi khác biệt đủ rõ.",
        "Không tính giao bóng: hỏng quả một thì chưa mất điểm.",
    ]
}
