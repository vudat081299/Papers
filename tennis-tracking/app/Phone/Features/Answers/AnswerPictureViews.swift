import SwiftUI
import TennisCore

/// Beside an answer: only the shape of it, the words are next to it.
@MainActor
struct SmallPicture: View {
    let picture: AnswerPicture

    var body: some View {
        switch picture {
        case .misses(let rates): VStack(spacing: 6) { ForEach(rates) { ShareBar(share: $0.share ?? 0, color: Palette.coral, height: 8) } }
        case .ground(let counts): SquaresChart(squares: counts.squares.filter { (-4..<4).contains($0.ahead) })
        case .goals(let goals): if let goal = goals.first { GoalSketch(goal: goal) }
        case .sessions(let values, let usual, _): BandChart(values: values, band: usual, height: 60)
        case .speeds(let speeds, let half): if let histogram = Histogram(speeds, quartiles: half) { HistogramChart(histogram: histogram, height: 60) }
        case .milestones: EmptyView()
        }
    }
}

/// On the page of a question, over the whole width and with its numbers.
@MainActor
struct LargePicture: View {
    let picture: AnswerPicture

    var body: some View {
        switch picture {
        case .misses(let rates): MissRows(rates: rates)
        case .ground(let counts): SquaresChart(squares: counts.squares)
        case .goals(let goals): GoalRows(goals: goals)
        case .milestones(let milestones): MilestoneTrack(milestones: milestones)
        case .sessions(let values, let usual, let metric):
            BandChart(values: values, band: usual, label: { metric.isRate ? Format.percent($0) : Format.number($0) }, height: 120)
        case .speeds(let speeds, let half):
            if let histogram = Histogram(speeds, quartiles: half) { HistogramChart(histogram: histogram, label: { Format.number($0) }, height: 140) }
        }
    }
}

private extension [CourtCell: Int] {
    var squares: [SquaresChart.Square] { map { .init(ahead: $0.key.x, across: $0.key.y, count: $0.value) } }
}

/// Grey, so that it does not look like one more rate.
@MainActor
private struct GoalSketch: View {
    let goal: AnswerGoal

    var body: some View {
        VStack(spacing: 5) {
            HStack {
                Text(Format.count(goal.done))
                Spacer(minLength: Space.xs)
                Text("\(Format.count(goal.goal)) \(goal.unit)")
            }
            .font(.footnote.weight(.medium).monospacedDigit()).foregroundStyle(Palette.faint).lineLimit(1)
            ShareBar(share: goal.share, color: Palette.faint, height: 8)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(goal.done) trên \(goal.goal) \(goal.unit)")
    }
}
