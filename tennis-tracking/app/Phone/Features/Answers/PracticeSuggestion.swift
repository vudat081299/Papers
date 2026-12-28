import Foundation
import TennisCore

/// BQ8: one suggestion, only from a clear answer. It promises nothing: the app has seen a link, not tried a cure.
struct PracticeSuggestion: Equatable, Sendable {
    static let question = "Tuần tới nên tập gì?"
    static let caution = "Gợi ý để thử. App chưa biết cách này có giúp bạn không."

    let title: String
    let detail: String

    init?(_ report: MissReport) {
        guard report.verdict == .moreMisses else { return nil }
        title = "Đến sớm, bước nhỏ, giữ thăng bằng"
        detail = "Bắt đầu di chuyển sớm hơn, thêm vài bước nhỏ để chỉnh chỗ đứng, và giữ thăng bằng cho tới khi đánh xong. Không phải đứng yên rồi mới đánh.\n\n"
            + "App thấy bạn hỏng nhiều hơn trên \(report.runningCount) cú lúc đang chạy, nhưng chưa biết cách này có giúp bạn không. Phiên thử nghiệm so hai cách để trả lời điều đó."
    }

    /// Footwork is a movement to learn, not a choice of shot.
    var trial: TrialDraft {
        TrialDraft(name: title, oldWay: "Đánh như thường lệ", newWay: "Đến sớm, bước nhỏ chỉnh chỗ đứng, giữ thăng bằng khi đánh", change: .technique)
    }

    /// Why there is no suggestion.
    static func missing(_ state: AnswerState) -> String {
        state == .waiting || state == .unclear ? "App chỉ gợi ý khi đã biết bạn hỏng nhiều trong tình huống nào."
            : "Chưa thấy việc chạy làm bạn hỏng nhiều hơn, nên app không gợi ý bài riêng."
    }
}
