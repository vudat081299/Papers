import Foundation

/// How far the app has come with a question. “Nothing seen” and “too few strokes” must never look alike.
enum AnswerState: Equatable, Sendable {
    case found, noDifference, unclear, waiting

    var symbol: String? {
        switch self {
        case .found: return nil
        case .noDifference: return "equal.circle.fill"
        case .unclear: return "questionmark.circle.fill"
        case .waiting: return "hourglass"
        }
    }
}

struct AnswerRate: Equatable, Sendable, Identifiable {
    enum Measure: Sendable { case missed, landed }

    let title: String
    let strokes: Int
    let share: Double
    let measure: Measure
    /// What the other rate is measured against.
    var isReference = false

    var id: String { title }
    var spoken: String { "\(title): \(measure == .missed ? "hỏng" : "vào") \(Format.percent(share)), \(strokes) cú" }
}

struct AnswerGoal: Equatable, Sendable, Identifiable {
    let title: String
    let done: Int
    let goal: Int

    var id: String { title }

    static func next(_ look: Int?, available: Int) -> [AnswerGoal] {
        look.map { [AnswerGoal(title: "Lần tính tới", done: available, goal: $0)] } ?? []
    }
}

/// A question of the player and all that the app says about it, in words and numbers ready to draw.
protocol Answer: Sendable {
    var question: String { get }
    var state: AnswerState { get }
    var headline: String { get }
    var symbol: String? { get }
    /// Empty unless the statistics allow a conclusion.
    var rates: [AnswerRate] { get }
    var note: String? { get }
    /// Never hidden behind a tap: without them the answer would be misread.
    var cautions: [String] { get }
    var goals: [AnswerGoal] { get }
    /// How it was worked out, in paragraphs.
    var detail: String { get }
}

extension Answer {
    var symbol: String? { state.symbol }
    var rates: [AnswerRate] { [] }
    var isConclusive: Bool { state == .found }

    static func paragraphs(_ parts: [String]) -> String {
        parts.map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }.joined(separator: "\n\n")
    }
}
