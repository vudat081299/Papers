import TennisCore

extension PlayerQuestion {
    /// How the large answer at the top of the page came about, and when it is worked out again.
    static func method(_ answer: MissAnswer) -> PlayerQuestion {
        let look = answer.milestones
        return PlayerQuestion("Câu trả lời trên từ đâu ra?", answer: look.next.map { "Tính lại khi có \($0) cú" } ?? "Đếm từ cú đã chấm",
                              scope: "Đang có \(look.available) cú thuận tay dùng được.",
                              picture: look.next.map { .goals([AnswerGoal(title: "Cú dùng được", done: look.available, goal: $0)]) },
                              page: Page(title: "Cách tính", figures: [
                                  Figure(title: "Các lần tính", remark: "Xem liên tục thì dễ gặp một khác biệt do may, nên app chỉ tính ở những mốc này.", picture: .milestones(look)),
                              ], explanation: answer.explanation))
    }

    /// Why there is no suggestion yet.
    static func noSuggestion(_ state: MissAnswer.State) -> PlayerQuestion {
        let isKnown: Bool
        switch state {
        case .found, .noDifference: isKnown = true
        case .waiting, .tooManyUnsure: isKnown = false
        }
        return PlayerQuestion("Tôi nên tập gì?", answer: isKnown ? "Chưa có gợi ý riêng" : "Chưa gợi ý được",
                              scope: isKnown ? "Chưa thấy việc chạy làm bạn hỏng nhiều hơn." : "App chỉ gợi ý khi đã biết bạn hỏng nhiều trong tình huống nào.", isWaiting: true,
                              page: Page(title: "Nên tập gì", explanation: [
                                  "App chỉ gợi ý một bài khi thấy rõ bạn hỏng nhiều hơn lúc đang chạy.",
                                  "Muốn tự thử một cách đánh khác thì tạo phiên thử ở trang Tập.",
                              ]))
    }
}
