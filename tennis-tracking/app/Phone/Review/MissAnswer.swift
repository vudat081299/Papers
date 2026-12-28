import Foundation
import TennisCore

/// Words for the miss analysis. No estimate is shown unless the statistics allow a conclusion.
struct MissAnswer: Equatable, Sendable {
    var headline: String
    var detail: String
    var isConclusive: Bool

    init(_ sessions: [SessionRows]) {
        let report = MissAnalysis.run(sessions.flatMap(\.rows))
        self.init(report, unverified: SessionRows.unverified(sessions, used: report.sessions))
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
            detail = "Mới có \(size). Cần từ \(TennisConfig.missMinSessions) buổi, mỗi nhóm từ \(TennisConfig.missMinGroup) cú, và phải có cả cú vào lẫn cú hỏng."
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
            // The player must not read a cause into it: whoever runs is usually also given the harder ball.
            detail += " App chỉ thấy hai điều này đi cùng nhau, chưa biết cái nào gây ra: bóng làm bạn phải chạy thường cũng khó đánh hơn."
        }
        if report.droppedSessions > 0 {
            detail += " Bỏ \(report.droppedSessions) buổi chỉ có cú lúc chạy hoặc chỉ có cú lúc đứng, vì ở đó không so được."
        }
        let clear = report.recordedCount - report.unsureCount
        if report.withoutPosition > 0, clear > 0 {
            detail += " \(report.withoutPosition) trên \(clear) cú thuận tay rõ kết quả (\(Format.percent(Double(report.withoutPosition) / Double(clear)))) không dùng được: không thấy bạn trong hình, hoặc bạn ở nửa sân xa, nơi app không đo được tốc độ chạy."
        }
        detail += SessionRows.nextLookNote(report.nextLook, available: report.available)
        detail += SessionRows.unfinishedNote(report.unfinished)
        detail += SessionRows.unverifiedNote(unverified)
    }
}

/// BQ8: one suggestion, only from a clear answer. It promises nothing: the app has seen a link, not tried a cure.
struct PracticeSuggestion: Equatable, Sendable {
    var title: String
    var detail: String

    init?(_ report: MissReport) {
        guard report.verdict == .moreMisses else { return nil }
        title = "Đến sớm, bước nhỏ, giữ thăng bằng"
        detail = "Bắt đầu di chuyển sớm hơn, thêm vài bước nhỏ để chỉnh chỗ đứng, và giữ thăng bằng cho tới khi đánh xong. Không phải đứng yên rồi mới đánh. Đây là gợi ý để thử: app thấy bạn hỏng nhiều hơn trên \(report.runningCount) cú lúc đang chạy, nhưng chưa biết cách này có giúp bạn không."
    }

    static let oldWay = "Đánh như thường lệ"
    static let newWay = "Đến sớm, bước nhỏ chỉnh chỗ đứng, giữ thăng bằng khi đánh"
}

/// BQ5. The library picks the drill with the most usable sessions: another drill late in a session would look like tiredness.
struct FatigueAnswer: Equatable, Sendable {
    var headline: String
    var detail: String
    var isConclusive: Bool

    init(_ sessions: [SessionRows]) {
        let report = MissAnalysis.fatigue(sessions: sessions.map { (info: $0.info, rows: $0.rows) })
        let same = report.drill == nil ? [] : sessions.filter { $0.drill == report.drill }
        self.init(report, unverified: SessionRows.unverified(same, used: report.sessions))
    }

    /// Nothing in the recording shows where one drill ends and the next begins.
    private static let sameDrill = " Chỉ đúng khi mỗi buổi bạn tập một bài từ đầu tới cuối: đổi bài giữa buổi cũng làm tỷ lệ hỏng đổi."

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
            detail = "Mới có \(size) dùng được. Cần ít nhất \(TennisConfig.missMinSessions) buổi cùng bài, có cả lúc chạy lẫn lúc đứng."
        }
        if isConclusive { detail += Self.sameDrill }
        detail += SessionRows.nextLookNote(report.nextLook, available: report.available)
        detail += SessionRows.unfinishedNote(report.unfinished)
        detail += SessionRows.unverifiedNote(unverified)
    }
}
