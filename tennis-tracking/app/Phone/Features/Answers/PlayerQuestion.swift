import TennisCore

/// A question of the player with everything the app says about it, ready to draw. A new question is one more value.
struct PlayerQuestion: Equatable, Identifiable, Sendable {
    enum Subject: Equatable, Sendable { case places, running, ground, tiredness, lastSession, swing }

    /// What the question opens.
    struct Page: Equatable, Sendable {
        var figures: [Figure] = []
        /// How it was worked out, in paragraphs.
        let explanation: [String]
    }

    struct Figure: Equatable, Sendable {
        var title: String?
        var remark: String?
        let picture: AnswerPicture
    }

    let subject: Subject
    let answer: String
    /// How much the answer rests on, and the caution it must not be read without. While waiting: what is missing.
    let scope: String
    /// “Nothing seen” and “too few strokes” must never look alike.
    var isWaiting = false
    /// While waiting: how far it is.
    var progress: AnswerGoal?
    /// Short, for the list. The whole of it is in `scope`.
    var warning: String?
    let page: Page

    var id: Subject { subject }

    init(_ subject: Subject, answer: String, scope: String, isWaiting: Bool = false, progress: AnswerGoal? = nil, warning: String? = nil, page: Page) {
        self.subject = subject
        self.answer = answer
        self.scope = scope
        self.isWaiting = isWaiting
        self.progress = progress
        self.warning = warning
        self.page = page
    }
}

extension PlayerQuestion.Subject {
    /// Its name in the list and in the bar of its page.
    var title: String {
        switch self {
        case .places: return "Chỗ hay hỏng"
        case .running: return "Hỏng khi chạy"
        case .ground: return "Chỗ hay đứng"
        case .tiredness: return "Hỏng cuối buổi"
        case .lastSession: return "Buổi gần nhất"
        case .swing: return "Tốc độ vung"
        }
    }

    /// In full, on its page.
    var question: String {
        switch self {
        case .places: return "Đứng đâu thì tôi hỏng?"
        case .running: return "Chạy thì tôi có hỏng thuận tay nhiều hơn không?"
        case .ground: return "Tôi hay đứng ở đâu?"
        case .tiredness: return "Cuối buổi tôi có hỏng nhiều hơn không?"
        case .lastSession: return "Buổi gần nhất có khác thường không?"
        case .swing: return "Tôi vung nhanh cỡ nào?"
        }
    }

    var symbol: String {
        switch self {
        case .places: return "xmark"
        case .running: return "figure.run"
        case .ground: return "mappin.and.ellipse"
        case .tiredness: return "battery.25percent"
        case .lastSession: return "calendar"
        case .swing: return "speedometer"
        }
    }
}

enum AnswerPicture: Equatable, Sendable {
    case misses([MissRate])
    /// Strokes on each square metre.
    case ground([CourtCell: Int])
    case goals([AnswerGoal])
    case milestones(Milestones)
    /// One number per session, the last one being the session in question.
    case sessions([Double], usual: ClosedRange<Double>?, metric: SessionComparison.Metric)
    case speeds([Double], half: ClosedRange<Double>)
}
