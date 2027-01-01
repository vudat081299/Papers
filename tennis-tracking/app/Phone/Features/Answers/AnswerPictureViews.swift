import SwiftUI
import TennisCore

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
