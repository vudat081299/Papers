/// How far a count is on its way to what the app needs.
struct AnswerGoal: Equatable, Sendable, Identifiable {
    let title: String
    let done: Int
    let goal: Int
    var unit = "cú"

    var id: String { title }
    var share: Double { Double(done) / Double(max(1, goal)) }
    var isReached: Bool { done >= goal }
    var text: String { isReached ? "đủ" : "\(done)/\(goal)" }
}
