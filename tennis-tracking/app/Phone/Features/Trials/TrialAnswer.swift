import Foundation
import TennisCore

struct TrialAnswer: Equatable, Sendable {
    var headline: String
    var detail: String

    /// Pushing the ball in is the easiest way to win this count.
    static let countsOnlyIn = "App chỉ đếm bóng vào sân, nên đánh nhẹ cho an toàn cũng được điểm cao."

    init(_ report: TrialReport, unverified: Int, change: Trial.Change? = nil) {
        let size = "\(report.newBlocks) lượt cách mới, \(report.oldBlocks) lượt cách cũ, \(report.newStrokes + report.oldStrokes) cú."
            + SessionRows.unverifiedNote(unverified)
        guard let diff = report.diff, let p = report.p, report.verdict != .notEnough else {
            headline = "Chưa rõ"
            detail = "Chưa đủ \(TennisConfig.trialMinBlocks) lượt có kết quả ở mỗi cách. Hiện có \(size)"
            return
        }
        let points = Format.number(abs(diff) * 100)
        let chance = p < 0.01 ? "dưới 1 trong 100 lần" : "khoảng \(Format.number(p * 100)) trong 100 lần"
        switch report.verdict {
        case .works: headline = "Cách mới có tác dụng"
        case .worse: headline = "Cách mới chưa tốt hơn lúc này"
        default: headline = "Chưa rõ"
        }
        let direction = diff >= 0 ? "cao hơn" : "thấp hơn"
        detail = report.verdict == .unclear
            ? "Tỷ lệ vào sân của cách mới \(direction) \(points) điểm phần trăm, nhưng xáo ngẫu nhiên cũng ra mức này \(chance). Tính trên \(size)"
            : "Tỷ lệ vào sân \(direction) \(points) điểm phần trăm. Xáo ngẫu nhiên chỉ ra mức này \(chance). Tính trên \(size)"
        if report.verdict == .worse {
            detail += change == .tactic ? " Kết quả này chỉ nói về lúc này, với những bóng này."
                : " Kết quả này chỉ nói về lúc này: kỹ thuật mới thường kém đi trước khi tốt lên. Tập thêm vài tuần rồi thử lại được."
        }
        detail += " " + Self.countsOnlyIn
    }
}
