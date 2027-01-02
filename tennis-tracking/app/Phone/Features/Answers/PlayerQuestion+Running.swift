import Foundation
import TennisCore

extension PlayerQuestion {
    /// `sessions`: oldest first. `missed`: opens the strokes behind the two rates.
    static func running(_ report: ChaseReport, _ sessions: [SessionRows], _ missed: MissedForehands) -> PlayerQuestion {
        let look = Milestones(report.look, until: report.until)
        let warning = unseen(sessions)
        let said = report.grade == .few ? waiting(report, sessions) : found(report, missed)
        // Without the warning the player would go on recording in vain, so its short form stands in the list.
        return PlayerQuestion(.running, answer: said.answer, scope: warning ?? said.scope, isWaiting: report.grade == .few, progress: said.progress,
                              warning: warning == nil ? nil : "Nhiều cú không dùng được",
                              page: Page(figures: said.figures + [Figure(title: "Các lần tính", remark: look.remark, picture: .milestones(look))],
                                         explanation: (said.explanation + [
                                             "Chỉ tính cú thuận, trái có kết quả rõ và biết bạn đang chạy (từ \(speed(TennisConfig.runningFrom)) m/s) hay đã đứng lại (dưới \(speed(TennisConfig.standingBelow)) m/s), thuộc loại cú đã chấm từ \(Format.percent(TennisConfig.adviceScored)) số cú có hình trong buổi.",
                                             "Xem liên tục thì dễ gặp một khác biệt do may, nên app chỉ tính ở những mốc trên.",
                                             SessionRows.unverifiedNote(sessions.prefix(report.look.sessions).filter { $0.isUnverified && $0.rows.contains { isGround($0) && $0.runMPS != nil } }.count),
                                         ]).paragraphs))
    }

    private struct Said {
        let answer: String
        let scope: String
        var progress: AnswerGoal?
        var figures: [Figure] = []
        let explanation: [String]
    }

    private static func isGround(_ row: ShotRow) -> Bool { [.forehand, .backhand].contains(row.kind) }
    private static func speed(_ mps: Double) -> String { Format.number(mps) }

    // MARK: With enough strokes

    private static func found(_ report: ChaseReport, _ missed: MissedForehands) -> Said {
        let change = report.difference, isMore = (change.d ?? 0) > 0
        let size = "\(Format.count(change.strokes)) cú, \(change.sessions) buổi."
        let method = "App so cú lúc chạy với cú lúc đứng trong từng buổi, cùng tay, cùng loại cú, cùng lúc trong pha bóng, tính cả chỗ đứng và phút thứ mấy, rồi gộp các buổi."
        guard report.isFound else {
            return Said(answer: "Chưa thấy khác biệt", scope: size + " " + ChangeWords.small,
                        explanation: [method, "Lúc chạy hỏng \(isMore ? "nhiều" : "ít") hơn \(ChangeWords.size(change, unit: " điểm phần trăm")), chưa đủ chắc để nói là có khác.", ChangeWords.basis(change), shift(report)])
        }
        let rates = [MissRate("Đang chạy", strokes: report.running.strokes, misses: report.running.misses, route: missed.running.route),
                     MissRate("Đã đứng lại", strokes: report.standing.strokes, misses: report.standing.misses, route: missed.standing.route)]
        return Said(answer: ChangeWords.headline(report.grade, isMore ? "Nhiều hơn khi đang chạy" : "Ít hơn khi đang chạy"),
                    // The player must not read a cause into it: whoever runs is usually also given the harder ball.
                    scope: [size, report.grade == .hint ? "Mới là dấu hiệu." : "", ChangeWords.noCause].filter { !$0.isEmpty }.joined(separator: " "),
                    figures: [Figure(title: "Phần cú hỏng", remark: "Chỉ đếm, thuận và trái tay gộp lại.", picture: .misses(rates))],
                    explanation: [
                        method,
                        "So như vậy thì lúc chạy hỏng \(isMore ? "nhiều" : "ít") hơn \(ChangeWords.size(change, unit: " điểm phần trăm")).",
                        isMore ? parts(report) : "",
                        shift(report),
                        "App chỉ thấy hai điều này đi cùng nhau: bóng làm bạn phải chạy thường cũng khó đánh hơn.",
                        ChangeWords.basis(change),
                    ])
    }

    private static func parts(_ report: ChaseReport) -> String {
        guard report.mixed == nil else { return "Các kiểu cú chưa tách rõ, nên chưa chia được phần nào đi cùng việc đổi kiểu." }
        func found(_ part: PooledSlope?) -> Double? { part?.grade == .clear || part?.grade == .hint ? part?.d : nil }
        return parts(style: found(report.byWay), same: found(report.sameWay))
    }

    /// How much of it goes along with another way of hitting, and how much is there with the same one. `nil`: nothing seen. Neither is called a cause.
    /// Each has a direction of its own: another way can go along with fewer misses while the whole is more.
    static func parts(style: Double?, same: Double?) -> String {
        func side(_ d: Double) -> String { "hỏng \(d > 0 ? "nhiều" : "ít") hơn \(ChangeWords.about(d)) điểm" }
        if min(style ?? 0, same ?? 0) < 0 {
            let sides = [style.map { "đánh kiểu khác khi chạy đi cùng việc " + side($0) }, same.map { "giữ nguyên kiểu thì lúc chạy " + side($0) }].compactMap { $0 }.joined(separator: "; ")
            return sides.prefix(1).uppercased() + sides.dropFirst() + "."
        }
        switch (style, same) {
        case (let style?, let same?): return "Trong đó \(ChangeWords.about(style)) điểm đi cùng việc đổi sang kiểu khác, \(ChangeWords.about(same)) điểm vẫn có khi giữ nguyên kiểu."
        case (_?, nil): return "Phần thấy rõ đi cùng việc đổi sang kiểu khác khi chạy."
        case (nil, _?): return "Phần thấy rõ vẫn có khi giữ nguyên kiểu."
        case (nil, nil): return "Chưa đủ rõ để chia phần nào đi cùng việc đổi kiểu, phần nào vẫn có khi giữ nguyên kiểu."
        }
    }

    private static func shift(_ report: ChaseReport) -> String {
        guard let shift = report.shift, shift.grade == .clear || shift.grade == .hint, let d = shift.d else { return "" }
        return "Khi chạy, bạn \(d > 0 ? "bỏ" : "giữ") kiểu quen thường hơn \(ChangeWords.about(d)) điểm phần trăm."
    }

    // MARK: Too early

    private static func waiting(_ report: ChaseReport, _ sessions: [SessionRows]) -> Said {
        let least = TennisConfig.adviceMinStrokes, enough = TennisConfig.adviceEnough
        let strokes = AnswerGoal(title: "Cú rõ kết quả", done: min(enough, report.look.have), goal: enough)
        let running = AnswerGoal(title: "Cú lúc chạy", done: report.running.strokes, goal: least)
        let standing = AnswerGoal(title: "Cú lúc đứng", done: report.standing.strokes, goal: least)
        let goals = [Figure(title: "Còn thiếu gì", picture: .goals([strokes, running, standing]))]
        let rule = "Cần từ \(least) cú lúc chạy, \(least) cú lúc đứng, trong ít nhất \(TennisConfig.askHintSessions) buổi có cả hai. Chưa thấy gì mà có dưới \(Format.count(enough)) cú thì chưa biết là không có khác biệt hay còn ít cú."

        func said(_ answer: String, _ scope: String, progress: AnswerGoal? = nil, time: TimeToAnswer? = nil) -> Said {
            Said(answer: answer, scope: (time.map { $0.text + ". " } ?? "") + scope, progress: progress, figures: goals, explanation: [rule])
        }
        switch report.missing {
        case .video:
            return said("Chưa biết lúc nào bạn chạy", "Cần quay video, đánh dấu vạch sân, và đánh ở nửa sân gần máy.")
        case .scored:
            return said("Nhiều buổi chấm chưa đủ", "Hãy chấm từ \(Format.percent(TennisConfig.adviceScored)) số cú có hình của mỗi loại. Chỉ chấm vài cú thì thường là cú hỏng, nên tỷ lệ sẽ sai.")
        case .results:
            return said("Chưa có cú nào đã chấm đủ", "Chấm kết quả các cú thuận, trái đã quay.", progress: strokes)
        case .running:
            let goal = running.isReached ? standing : running, runs = !running.isReached
            return said("Cần thêm cú lúc \(runs ? "chạy" : "đứng")", "Cần ít nhất \(least) cú có kết quả rõ.", progress: goal,
                        time: TimeToAnswer(sessions, missing: goal.goal - goal.done) { isGround($0) && $0.movement == (runs ? .running : .standing) })
        case .strokes:
            return said("Chưa đủ cú để biết", "Cần thêm chừng \(Format.count(report.needed)) cú rõ kết quả.", progress: strokes,
                        time: TimeToAnswer(sessions, missing: report.needed) { [.forehand, .backhand, .forehandVolley, .backhandVolley].contains($0.kind) })
        default:
            let count = TennisConfig.askHintSessions
            return said("Cần thêm \(max(1, count - report.difference.sessions)) buổi", "Cần ít nhất \(count) buổi có cả cú lúc chạy và cú lúc đứng đã chấm.",
                        progress: AnswerGoal(title: "Số buổi", done: report.difference.sessions, goal: count, unit: "buổi"))
        }
    }

    /// Recording more results does not help a player whose camera does not see them.
    private static func unseen(_ sessions: [SessionRows]) -> String? {
        let clear = sessions.flatMap(\.rows).filter { isGround($0) && $0.outcome?.isMiss != nil }
        let lost = clear.filter { $0.runMPS == nil }.count
        guard lost * 2 > clear.count else { return nil }
        return "\(Format.count(lost)) trên \(Format.count(clear.count)) cú đã chấm không dùng được vì app không biết bạn chạy hay đứng. Hãy đánh dấu vạch sân, đặt máy thấy cả người, và đánh ở nửa sân gần máy."
    }
}
