import SwiftUI
import TennisCore

/// The session just played: its numbers, where the strokes were hit, and the results still to record.
@MainActor
struct LatestSessionCard: View {
    let card: SessionCard
    let state: AnalysisState?
    let tally: [StrokeKind: Int]?
    let showsTime: Bool
    /// `nil` until it is read.
    let review: ReviewModel?
    let onOpen: () -> Void
    let onRecord: (OutcomeWalkView.Purpose) -> Void

    var body: some View {
        CardFrame(card.title(showsTime: showsTime)) {
            Button(action: onOpen) { overview.contentShape(Rectangle()) }.buttonStyle(.plain)
            if let review, let prompt = RecordPrompt(review, isMain: false, start: onRecord) { CardPart { prompt } }
        } trailing: {
            Tag("Mới nhất")
        }
    }

    private var overview: some View {
        VStack(alignment: .leading, spacing: 0) {
            StatPart(SessionStats.all(strokes: card.strokeCount, results: review.map { OutcomeTally($0.items) }, seconds: card.videoSeconds))
            if let status = SessionStatus(state) { CardPart { StatusPill(status) } }
            court
            if let tally, !tally.isEmpty {
                CardPart(spacing: Space.s) {
                    if let drill = card.info.drill { Text(drill).font(.subheadline).foregroundStyle(Palette.faint) }
                    SplitBar.kinds(tally)
                    KindKey(counts: tally)
                }
            }
        }
    }

    @ViewBuilder private var court: some View {
        if let review {
            let map = CourtMap(review.items)
            if !map.spots.isEmpty {
                FigurePart { StrokeCourt(map: map).frame(maxHeight: 200) }.accessibilityHidden(true)
            }
        }
    }
}
