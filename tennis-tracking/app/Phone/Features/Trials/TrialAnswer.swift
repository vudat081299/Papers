import Foundation
import TennisCore

struct TrialAnswer: Answer, Equatable {
    /// Pushing the ball in is the easiest way to win this count.
    static let countsOnlyIn = "App chỉ đếm bóng vào sân, nên đánh nhẹ cho an toàn cũng được điểm cao."

    let question = "Cách mới có đưa bóng vào sân nhiều hơn không?"
    let state: AnswerState
    /// The new way did better, and not by chance.
    let isGood: Bool
    let headline: String
    let symbol: String?
    let rates: [AnswerRate]
    let note: String?
    let cautions: [String]
    let goals: [AnswerGoal] = []
    let detail: String

    init(_ report: TrialReport, unverified: Int, change: Trial.Change? = nil, shares: TrialShares? = nil) {
        isGood = report.verdict == .works
        let size = "\(report.newBlocks) lượt cách mới, \(report.oldBlocks) lượt cách cũ, \(report.newStrokes + report.oldStrokes) cú."
            + SessionRows.unverifiedNote(unverified)
        guard let diff = report.diff, let p = report.p, report.verdict != .notEnough else {
            state = .waiting
            headline = "Chưa rõ"
            symbol = state.symbol
            (rates, cautions) = ([], [])
            note = "Chưa đủ \(TennisConfig.trialMinBlocks) lượt có kết quả ở mỗi cách."
            detail = "Chưa đủ \(TennisConfig.trialMinBlocks) lượt có kết quả ở mỗi cách. Hiện có \(size)"
            return
        }
        let points = Format.number(abs(diff) * 100)
        let chance = p < 0.01 ? "dưới 1 trong 100 lần" : "khoảng \(Format.number(p * 100)) trong 100 lần"
        let direction = diff >= 0 ? "cao hơn" : "thấp hơn"
        let isClear = report.verdict != .unclear
        state = isClear ? .found : .unclear
        switch report.verdict {
        case .works: (headline, symbol) = ("Cách mới có tác dụng", "checkmark.seal.fill")
        case .worse: (headline, symbol) = ("Cách mới chưa tốt hơn lúc này", nil)
        default: (headline, symbol) = ("Chưa rõ", state.symbol)
        }
        note = isClear ? "Tỷ lệ vào sân \(direction) \(points) điểm phần trăm."
            : "Cách mới \(direction) \(points) điểm phần trăm, nhưng chênh chừng ấy có thể chỉ do may."
        rates = shares.map { shares in
            [AnswerRate(title: "Cách mới", strokes: report.newStrokes, share: shares.new, measure: .landed),
             AnswerRate(title: "Cách cũ", strokes: report.oldStrokes, share: shares.old, measure: .landed, isReference: true)]
        } ?? []
        cautions = (report.verdict == .worse ? [Self.onlyNow(change)] : []) + [Self.countsOnlyIn]
        detail = Self.paragraphs([
            isClear ? "Tỷ lệ vào sân \(direction) \(points) điểm phần trăm. Xáo ngẫu nhiên các lượt chỉ ra mức này \(chance)."
                : "Tỷ lệ vào sân của cách mới \(direction) \(points) điểm phần trăm, nhưng xáo ngẫu nhiên các lượt cũng ra mức này \(chance).",
            "Tính trên \(size)",
            "Mỗi tỷ lệ là trung bình của các lượt, lượt nào cũng nặng như nhau.",
        ])
    }

    private static func onlyNow(_ change: Trial.Change?) -> String {
        change == .tactic ? "Kết quả này chỉ nói về lúc này, với những bóng này."
            : "Kết quả này chỉ nói về lúc này: kỹ thuật mới thường kém đi trước khi tốt lên. Tập thêm vài tuần rồi thử lại được."
    }
}
