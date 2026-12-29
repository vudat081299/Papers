import Foundation
import TennisCore

/// Whether the player misses more forehands on the run, in words. A rate exists only where the statistics allow a conclusion.
struct MissAnswer: Equatable, Sendable {
    struct Rate: Equatable, Sendable {
        let strokes: Int
        let missed: Double
    }

    struct Waiting: Equatable, Sendable {
        let strokes: AnswerGoal
        /// The other things that must come together, whether reached or not.
        let conditions: [AnswerGoal]
        let time: TimeToAnswer?
    }

    enum State: Equatable, Sendable {
        case waiting(Waiting)
        case found(running: Rate, standing: Rate)
        case noDifference(running: Int, standing: Int)
        case tooManyUnsure(unsure: Int, recorded: Int)
    }

    static let question = "Chạy thì tôi có hỏng thuận tay nhiều hơn không?"

    let state: State
    let headline: String
    /// What the answer rests on, or why there is none.
    let scope: String
    /// Never hidden behind a tap: without it the player would go on recording in vain.
    let warning: String?
    let explanation: [String]
    let milestones: Milestones

    init(_ report: MissReport, unverified: Int = 0, time: TimeToAnswer? = nil) {
        let size = "\(report.n) cú trong \(report.sessions) buổi (\(report.runningCount) cú lúc đang chạy, \(report.standingCount) cú lúc đã đứng lại)"
        let method: String
        switch report.verdict {
        case .notEnough:
            state = .waiting(Self.waiting(report, time))
            headline = Self.need(report)
            scope = "Đủ cả thì app tính lần đầu. Lúc ấy vẫn có thể chưa rõ." + SessionRows.unfinishedNote(report.unfinished)
            method = "Mới có \(size). Cần từ \(TennisConfig.missMinTotal) cú trong ít nhất \(TennisConfig.missMinSessions) buổi, mỗi nhóm từ \(TennisConfig.missMinGroup) cú, và phải có cả cú vào lẫn cú hỏng."
        case .tooManyUnsure:
            state = .tooManyUnsure(unsure: report.unsureCount, recorded: report.recordedCount)
            headline = "Chưa rõ"
            scope = "Nhiều cú “Không rõ” quá thì kết quả dễ lệch. Phóng to và xem chậm để ít cú “Không rõ” hơn; vẫn chấm mọi cú."
            method = "Bạn chấm “Không rõ” cho \(report.unsureCount) trên \(report.recordedCount) cú thuận tay, quá \(Format.percent(TennisConfig.missMaxUnsure)), nên app không kết luận."
        case .noDifferenceSeen:
            state = .noDifference(running: report.runningCount, standing: report.standingCount)
            headline = "Chưa thấy khác biệt"
            scope = "Khác biệt nhỏ thì chừng này cú chưa thấy được."
            method = "Tính trên \(size), chưa thấy lúc chạy hỏng nhiều hay ít hơn lúc đứng."
        case .moreMisses, .fewerMisses:
            state = .found(running: Rate(strokes: report.runningCount, missed: report.runningRate ?? 0),
                           standing: Rate(strokes: report.standingCount, missed: report.standingRate ?? 0))
            headline = report.verdict == .moreMisses ? "Nhiều hơn khi đang chạy" : "Ít hơn khi đang chạy"
            // The player must not read a cause into it: whoever runs is usually also given the harder ball.
            scope = "\(Format.count(report.n)) cú, \(report.sessions) buổi. Đi cùng nhau, chưa chắc cái nào gây ra."
            method = "Tỷ lệ hỏng của hai nhóm đã tính ở cùng độ sâu và tốc độ vung, trên \(size)."
        }
        warning = Self.lostWarning(report)
        milestones = Milestones(available: report.available, next: report.nextLook)
        explanation = [
            method,
            state.isFound ? "App chỉ thấy hai điều này đi cùng nhau, chưa biết cái nào gây ra: bóng làm bạn phải chạy thường cũng khó đánh hơn." : "",
            "Chỉ tính cú thuận tay có kết quả rõ, có vị trí, và rõ là đang chạy hoặc đã đứng lại." + Self.dropped(report) + Self.lost(report),
            SessionRows.unfinishedNote(report.unfinished),
            SessionRows.unverifiedNote(unverified),
        ].paragraphs
    }

    // MARK: Waiting

    private static func waiting(_ report: MissReport, _ time: TimeToAnswer?) -> Waiting {
        Waiting(strokes: AnswerGoal(title: "Cú dùng được", done: report.available, goal: report.nextLook ?? TennisConfig.missMinTotal),
                conditions: [AnswerGoal(title: "Số buổi", done: report.sessions, goal: TennisConfig.missMinSessions, unit: "buổi"),
                             AnswerGoal(title: "Cú lúc chạy", done: report.runningCount, goal: TennisConfig.missMinGroup),
                             AnswerGoal(title: "Cú lúc đứng", done: report.standingCount, goal: TennisConfig.missMinGroup)],
                time: time)
    }

    private static func need(_ report: MissReport) -> String {
        let running = max(0, TennisConfig.missMinGroup - report.runningCount)
        let standing = max(0, TennisConfig.missMinGroup - report.standingCount)
        let sessions = max(0, TennisConfig.missMinSessions - report.sessions)
        if report.n >= TennisConfig.missMinTotal, running + standing + sessions == 0 { return "Cần cả cú vào lẫn cú hỏng" }
        let strokes = max(0, (report.nextLook ?? 0) - report.available)
        if strokes > 0, strokes >= running + standing { return "Cần thêm \(strokes) cú" }
        if running > 0, standing > 0 { return "Cần thêm \(running + standing) cú" }
        if running > 0 { return "Cần thêm \(running) cú lúc chạy" }
        if standing > 0 { return "Cần thêm \(standing) cú lúc đứng" }
        return "Cần thêm \(sessions) buổi"
    }

    // MARK: Strokes left out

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
    private static func lostWarning(_ report: MissReport) -> String? {
        let clear = report.recordedCount - report.unsureCount
        guard clear > 0, report.withoutPosition * 2 > clear else { return nil }
        return "\(report.withoutPosition) trên \(clear) cú đã chấm không dùng được vì app không biết bạn chạy hay đứng. Hãy đánh dấu vạch sân, đặt máy thấy cả người, và đánh ở nửa sân gần máy."
    }
}

extension MissAnswer.State {
    var isFound: Bool { if case .found = self { return true } else { return false } }
}
