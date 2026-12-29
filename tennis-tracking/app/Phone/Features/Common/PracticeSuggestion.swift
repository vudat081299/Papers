import Foundation
import TennisCore

/// One thing to try next time. It promises nothing: the app has seen a link, not tried a cure.
struct PracticeSuggestion: Equatable, Sendable {
    static let keep = "Chưa thấy chỗ nào hỏng nhiều hơn hẳn. Cứ giữ bài đang tập."

    /// What to say when there is nothing to try yet.
    static func instead(_ practice: NextPractice, needed: Int) -> String { practice == .record ? AdviceGoal.missing(needed) : keep }

    let attempt: NextPractice.Attempt
    let cell: LostReport.Cell

    init?(_ practice: NextPractice) {
        guard case .attempt(let attempt, let cell) = practice else { return nil }
        (self.attempt, self.cell) = (attempt, cell)
    }

    var title: String { "Buổi tới thử: \(attempt.title.prefix(1).lowercased())\(attempt.title.dropFirst())" }

    var evidence: String {
        let own = "\(cell.title): hỏng \(Format.percent(cell.rate)) trong \(Format.count(cell.strokes)) cú"
        let other = cell.otherRate.map { "; \(cell.others.lowercased()) hỏng \(Format.percent($0))" } ?? ""
        return own + other + ". Hai điều đi cùng nhau, chưa chắc cái nào gây ra."
    }

    var trial: TrialDraft { TrialDraft(name: attempt.title, oldWay: "Đánh như thường lệ", newWay: attempt.newWay, change: attempt.change) }
}

extension NextPractice.Attempt {
    var title: String {
        switch self {
        case .closer: return "Đứng gần vạch hơn"
        case .back: return "Lùi thêm nửa mét"
        case .early: return "Đến sớm, bước nhỏ"
        case .otherWay: return "Dùng kiểu kia"
        case .margin: return "Đánh cao qua lưới hơn"
        }
    }

    var newWay: String {
        switch self {
        case .closer: return "Lên gần vạch cuối hơn nửa mét trước khi đánh"
        case .back: return "Lùi sau vạch thêm nửa mét trước khi đánh"
        case .early: return "Di chuyển sớm hơn, vài bước nhỏ chỉnh chỗ đứng, giữ thăng bằng"
        case .otherWay: return "Ở những quả ấy, đánh bằng kiểu còn lại"
        case .margin: return "Nhắm cao hơn lưới khoảng một mét, vào giữa sân"
        }
    }

    /// Footwork is a movement to learn, the others are a choice.
    var change: Trial.Change { self == .early ? .technique : .tactic }
}
