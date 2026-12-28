import Foundation
import TennisCore

/// Words for the miss analysis. No estimate is shown unless the statistics allow a conclusion.
struct MissAnswer: Answer, Equatable {
    static let minSessions = TennisConfig.missMinSessions

    let question = "Tôi hỏng cú thuận tay khi nào?"
    let state: AnswerState
    let headline: String
    let rates: [AnswerRate]
    let note: String?
    let cautions: [String]
    let goals: [AnswerGoal]
    let detail: String

    init(_ sessions: [SessionRows]) {
        let report = MissAnalysis.run(sessions.flatMap(\.rows))
        self.init(report, unverified: SessionRows.unverified(sessions, used: report.sessions))
    }

    init(_ report: MissReport, unverified: Int) {
        let method: String
        let size = "\(report.n) cú trong \(report.sessions) buổi (\(report.runningCount) cú lúc đang chạy, \(report.standingCount) cú lúc đã đứng lại)"
        switch report.verdict {
        case .tooManyUnsure:
            state = .unclear
            headline = "Chưa rõ"
            note = "\(report.unsureCount) trên \(report.recordedCount) cú ghi “Không rõ”. Quá \(Format.percent(TennisConfig.missMaxUnsure)) thì kết quả dễ lệch."
            method = "Bạn ghi “Không rõ” cho \(report.unsureCount) trên \(report.recordedCount) cú thuận tay, nên app không kết luận. Phóng to và xem chậm để ít cú “Không rõ” hơn; vẫn ghi mọi cú."
        case .notEnough:
            state = .waiting
            headline = "Chưa đủ cú"
            note = Self.need(report)
            method = "Mới có \(size). Cần từ \(Self.minSessions) buổi, mỗi nhóm từ \(TennisConfig.missMinGroup) cú, và phải có cả cú vào lẫn cú hỏng."
        case .noDifferenceSeen:
            state = .noDifference
            headline = "Chưa thấy khác biệt"
            note = "Đã so \(report.runningCount) cú lúc chạy với \(report.standingCount) cú lúc đứng. Khác biệt nhỏ thì chừng này cú chưa thấy được."
            method = "Tính trên \(size), chưa thấy lúc chạy hỏng nhiều hay ít hơn lúc đứng."
        case .moreMisses, .fewerMisses:
            state = .found
            headline = report.verdict == .moreMisses ? "Nhiều hơn khi đang chạy" : "Ít hơn khi đang chạy"
            note = nil
            method = "Tỷ lệ hỏng của hai nhóm đã tính ở cùng độ sâu và tốc độ vung, trên \(size)."
        }
        rates = Self.rates(report)
        goals = state == .waiting ? Self.missing(report) : AnswerGoal.next(report.nextLook, available: report.available)
        // The player must not read a cause into it: whoever runs is usually also given the harder ball.
        cautions = (state == .found ? ["Hai điều này đi cùng nhau, chưa chắc cái nào gây ra."] : []) + Self.lostWarning(report)
        detail = Self.paragraphs([
            method,
            state == .found ? "App chỉ thấy hai điều này đi cùng nhau, chưa biết cái nào gây ra: bóng làm bạn phải chạy thường cũng khó đánh hơn." : "",
            "Chỉ tính cú thuận tay có kết quả rõ, có vị trí, và rõ là đang chạy hoặc đã đứng lại." + Self.dropped(report) + Self.lost(report),
            SessionRows.nextLookNote(report.nextLook, available: report.available) + SessionRows.unfinishedNote(report.unfinished),
            SessionRows.unverifiedNote(unverified),
        ])
    }

    private static func rates(_ report: MissReport) -> [AnswerRate] {
        guard let running = report.runningRate, let standing = report.standingRate else { return [] }
        return [AnswerRate(title: "Đang chạy", strokes: report.runningCount, share: running, measure: .missed),
                AnswerRate(title: "Đã đứng lại", strokes: report.standingCount, share: standing, measure: .missed)]
    }

    private static func need(_ report: MissReport) -> String {
        let needed = OutcomeQueue.needed(report)
        if needed > report.unfinished { return "Cần thêm ít nhất \(needed - report.unfinished) cú thuận tay rõ kết quả." }
        if report.sessions < minSessions { return "Cần kết quả của ít nhất \(minSessions) buổi, đang có \(report.sessions)." }
        return report.unfinished > 0 ? "Ghi nốt những buổi đang ghi dở là có thể đủ." : "Cần có cả cú vào lẫn cú hỏng, trong nhiều buổi hơn."
    }

    private static func missing(_ report: MissReport) -> [AnswerGoal] {
        let group = TennisConfig.missMinGroup
        return [AnswerGoal(title: "Cú dùng được", done: report.available, goal: report.nextLook ?? TennisConfig.missMinTotal),
                AnswerGoal(title: "Trong đó: đang chạy", done: report.runningCount, goal: group),
                AnswerGoal(title: "Trong đó: đã đứng lại", done: report.standingCount, goal: group),
                AnswerGoal(title: "Buổi dùng được", done: report.sessions, goal: minSessions)].filter { $0.done < $0.goal }
    }

    private static func dropped(_ report: MissReport) -> String {
        report.droppedSessions == 0 ? "" : " Bỏ \(report.droppedSessions) buổi chỉ có cú lúc chạy hoặc chỉ có cú lúc đứng, vì ở đó không so được."
    }

    private static func lost(_ report: MissReport) -> String {
        let clear = report.recordedCount - report.unsureCount
        guard report.withoutPosition > 0, clear > 0 else { return "" }
        let share = Format.percent(Double(report.withoutPosition) / Double(clear))
        return " \(report.withoutPosition) trên \(clear) cú thuận tay rõ kết quả (\(share)) không dùng được: không thấy bạn trong hình, hoặc bạn ở nửa sân xa, nơi app không đo được tốc độ chạy."
    }

    /// Recording more results does not help a player whose camera does not see them.
    private static func lostWarning(_ report: MissReport) -> [String] {
        let clear = report.recordedCount - report.unsureCount
        guard report.withoutPosition * 2 > clear else { return [] }
        return ["\(report.withoutPosition) trên \(clear) cú đã ghi không dùng được vì app không biết bạn chạy hay đứng. Hãy đánh dấu vạch sân, đặt máy thấy cả người, và đánh ở nửa sân gần máy."]
    }
}
