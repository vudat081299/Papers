import TennisCore

/// How far the strokes with a clear result have come, while it is too early for an advice.
struct AdviceGoal: Equatable, Sendable {
    let done: Int
    /// The advice is worked out anew only here.
    let next: Int

    /// `nil` when more strokes are not what is missing.
    init?(_ report: LostReport) {
        guard report.grade == .few, report.needed > 0 else { return nil }
        done = TennisConfig.adviceEnough - report.needed
        var due = TennisConfig.adviceLook
        while due <= done { due *= 2 }
        next = due
    }

    /// The same words as on the web page. `needed` 0: the strokes come from too few sessions, or cannot be compared.
    static func missing(_ needed: Int) -> String {
        needed > 0 ? "Chưa đủ cú để biết. Cần thêm chừng \(Format.count(needed)) cú rõ kết quả." : "Chưa đủ để biết. Cần chấm thêm vài buổi nữa."
    }
}
