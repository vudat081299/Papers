import TennisCore

/// A question of the player with everything the app says about it, ready to draw. A new question is one more value.
struct PlayerQuestion: Equatable, Identifiable, Sendable {
    /// What the question opens.
    struct Page: Equatable, Sendable {
        /// Short, for the navigation bar.
        let title: String
        var figures: [Figure] = []
        /// How it was worked out, in paragraphs.
        let explanation: [String]
    }

    struct Figure: Equatable, Sendable {
        var title: String?
        var remark: String?
        let picture: AnswerPicture
    }

    let question: String
    let answer: String
    /// How much the answer rests on, and the caution it must not be read without. While waiting: what is missing.
    let scope: String
    /// “Nothing seen” and “too few strokes” must never look alike.
    var isWaiting = false
    /// Small, beside the answer.
    var picture: AnswerPicture?
    let page: Page

    var id: String { question }

    init(_ question: String, answer: String, scope: String, isWaiting: Bool = false, picture: AnswerPicture? = nil, page: Page) {
        self.question = question
        self.answer = answer
        self.scope = scope
        self.isWaiting = isWaiting
        self.picture = picture
        self.page = page
    }
}

enum AnswerPicture: Equatable, Sendable {
    /// Where balls in and misses were hit from.
    case places(EarlyLook.Places)
    case results([ShotOutcome: Int])
    /// Strokes on each square metre.
    case ground([HeatMap.Cell: Int])
    case goals([AnswerGoal])
    case milestones(Milestones)
    /// One number per session, the last one being the session in question.
    case sessions([Double], usual: ClosedRange<Double>?, metric: SessionComparison.Metric)
    case speeds([Double], half: ClosedRange<Double>)
}
