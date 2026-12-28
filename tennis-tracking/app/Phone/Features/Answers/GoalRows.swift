import SwiftUI

/// What must come together, one line each: how far it is, or that it is enough.
@MainActor
struct GoalRows: View {
    let goals: [AnswerGoal]

    var body: some View {
        VStack(spacing: Space.m) { ForEach(goals) { GoalRow(goal: $0) } }
    }
}

@MainActor
private struct GoalRow: View {
    let goal: AnswerGoal
    @Environment(\.dynamicTypeSize) private var typeSize
    @ScaledMetric(relativeTo: .subheadline) private var nameWidth: CGFloat = 112
    @ScaledMetric(relativeTo: .subheadline) private var countWidth: CGFloat = 58

    var body: some View {
        Group {
            if typeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: Space.xs) {
                    name
                    count
                    bar
                }
            } else {
                HStack(spacing: Space.m) {
                    name.frame(width: nameWidth, alignment: .leading)
                    bar
                    count.frame(width: countWidth, alignment: .trailing)
                }
            }
        }
        .font(.subheadline.weight(.medium))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(goal.title): \(goal.done) trên \(goal.goal)\(goal.isReached ? ", đủ" : "")")
    }

    private var name: some View { Text(goal.title) }
    private var count: some View { Text(goal.text).fontWeight(.semibold).monospacedDigit().lineLimit(1) }
    private var bar: some View { ShareBar(share: goal.share, color: Palette.jade, height: 8) }
}
