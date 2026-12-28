import Foundation
import TennisCore

/// How a finished trial came out, in words.
struct TrialAnswer: Equatable, Sendable {
    struct Arm: Equatable, Sendable {
        let title: String
        let share: Double
        let blocks: Int
        let strokes: Int
    }

    /// Pushing the ball in is the easiest way to win this count.
    static let countsOnlyIn = "App chỉ đếm bóng vào sân, nên đánh nhẹ cho an toàn cũng ra kết quả cao."

    let verdict: TrialVerdict
    /// For the row of an earlier trial.
    let headline: String
    /// Answers “có đỡ hỏng không?”, for the top of the page.
    let answer: String
    /// New way, then old way; empty without enough blocks.
    let arms: [Arm]
    let chance: Chance?
    let cautions: [String]
    let explanation: [String]

    struct Chance: Equatable, Sendable {
        let title: String
        let remark: String
        let shuffles: TrialChance
        let difference: Double
    }

    init(_ result: TrialProgress.Result, unverified: Int = 0, change: Trial.Change? = nil) {
        let report = result.report
        verdict = report.verdict
        let size = "Tính trên \(report.newBlocks) lượt cách mới, \(report.oldBlocks) lượt cách cũ, \(report.newStrokes + report.oldStrokes) cú."
            + SessionRows.unverifiedNote(unverified)
        guard let difference = report.diff, let p = report.p, let shares = TrialShares(result.blocks) else {
            headline = "Chưa rõ"
            answer = "Chưa rõ, còn thiếu lượt"
            (arms, chance, cautions) = ([], nil, [])
            explanation = ["Chưa đủ \(TennisConfig.trialMinBlocks) lượt có kết quả ở mỗi cách.", size]
            return
        }
        let gain = Self.gain(difference)
        switch report.verdict {
        case .works: (headline, answer) = ("Cách mới có tác dụng", "Có, vào thêm \(gain)")
        case .worse: (headline, answer) = ("Cách mới chưa tốt hơn lúc này", "Lúc này thì chưa, vào ít hơn \(gain)")
        case .unclear, .notEnough: (headline, answer) = ("Chưa rõ", "Chưa rõ, chênh lệch có thể do may")
        }
        arms = [Arm(title: "Cách mới", share: shares.new, blocks: report.newBlocks, strokes: report.newStrokes),
                Arm(title: "Cách cũ", share: shares.old, blocks: report.oldBlocks, strokes: report.oldStrokes)]
        let often = p < 0.01 ? "dưới 1 trong 100 lần" : "khoảng \(Format.number(p * 100)) trong 100 lần"
        chance = result.chance.map { shuffles in
            Chance(title: report.verdict == .unclear ? "Có thể chỉ do may" : "Khó mà do may", remark: "Xáo ngẫu nhiên, \(often) chênh cỡ này.",
                   shuffles: shuffles, difference: difference)
        }
        cautions = (report.verdict == .worse ? [Self.onlyNow(change)] : []) + [Self.countsOnlyIn]
        explanation = [
            "Mỗi tỷ lệ là trung bình của các lượt, lượt nào cũng nặng như nhau. App xáo ngẫu nhiên nhãn cách cũ, cách mới giữa các lượt \(Format.count(TennisConfig.trialPermutations)) lần, rồi đếm bao nhiêu lần chênh lệch lớn bằng hoặc hơn của bạn.",
            size,
        ]
    }

    /// In balls out of ten, or out of a hundred when that would be less than one.
    static func gain(_ difference: Double) -> String {
        let size = abs(difference) * 10
        guard size >= 0.95 else { return "\(max(1, Int((size * 10).rounded()))) cú mỗi 100 cú" }
        let whole = size.rounded()
        let nearly = abs(size - whole) < 0.05 ? "" : size < whole ? "gần " : "hơn "
        return "\(nearly)\(Int(whole)) cú mỗi 10 cú"
    }

    private static func onlyNow(_ change: Trial.Change?) -> String {
        change == .tactic ? "Kết quả này chỉ nói về lúc này, với những bóng này."
            : "Kết quả này chỉ nói về lúc này: kỹ thuật mới thường kém đi trước khi tốt lên. Tập thêm vài tuần rồi thử lại được."
    }
}
