import TennisCore

extension PlayerQuestion {
    /// BQ4. `missed`: opens the strokes behind the two rates.
    static func running(_ answer: MissAnswer, _ missed: MissedForehands) -> PlayerQuestion {
        let look = answer.milestones
        var figures: [Figure] = []
        var picture: AnswerPicture?
        var isWaiting = false
        var scope = answer.scope
        switch answer.state {
        case .waiting(let waiting):
            isWaiting = true
            picture = .goals([waiting.strokes])
            figures = [Figure(title: "Còn thiếu gì", picture: .goals([waiting.strokes] + waiting.conditions))]
            if let time = waiting.time { scope = time.text + ". " + scope }
        case .tooManyUnsure: isWaiting = true
        case .found(let running, let standing):
            let rates = [MissRate("Đang chạy", strokes: running.strokes, share: running.missed, route: missed.running.route),
                         MissRate("Đã đứng lại", strokes: standing.strokes, share: standing.missed, route: missed.standing.route)]
            picture = .misses(rates)
            figures = [Figure(title: "Phần cú hỏng", picture: .misses(rates))]
        case .noDifference: break
        }
        figures.append(Figure(title: "Các lần tính", remark: "Xem liên tục thì dễ gặp một khác biệt do may, nên app chỉ tính ở những mốc này.",
                              picture: .milestones(look)))
        // Without the warning the player would go on recording in vain, so it is not hidden behind a tap.
        return PlayerQuestion(MissAnswer.question, answer: answer.headline, scope: answer.warning ?? scope, isWaiting: isWaiting, picture: picture,
                              page: Page(title: "Lúc chạy, lúc đứng", figures: figures, explanation: answer.explanation))
    }
}
