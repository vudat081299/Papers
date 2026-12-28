import Foundation
import TennisCore

/// BQ8: one suggestion, only from a clear answer. It promises nothing: the app has seen a link, not tried a cure.
struct PracticeSuggestion: Equatable, Sendable {
    static let remark = "Gợi ý tập 3 đến 4 tuần, rồi thử xem có đỡ hỏng"

    let title: String
    let explanation: [String]

    init?(_ report: MissReport) {
        guard report.verdict == .moreMisses else { return nil }
        title = "Đến sớm, bước nhỏ"
        explanation = [
            "Bắt đầu di chuyển sớm hơn, thêm vài bước nhỏ để chỉnh chỗ đứng, và giữ thăng bằng cho tới khi đánh xong. Không phải đứng yên rồi mới đánh.",
            "App thấy bạn hỏng nhiều hơn trên \(report.runningCount) cú lúc đang chạy, nhưng chưa biết cách này có giúp bạn không. Phiên thử so hai cách để trả lời điều đó.",
        ]
    }

    /// Footwork is a movement to learn, not a choice of shot.
    var trial: TrialDraft {
        TrialDraft(name: title, oldWay: "Đánh như thường lệ", newWay: "Đến sớm, bước nhỏ chỉnh chỗ đứng, giữ thăng bằng khi đánh", change: .technique)
    }
}
