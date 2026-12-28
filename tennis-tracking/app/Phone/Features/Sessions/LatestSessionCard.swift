import SwiftUI
import TennisCore

/// The session just played: how many strokes, where they were hit, and the results still to record.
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
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        Card {
            Button(action: onOpen) { overview.contentShape(Rectangle()) }.buttonStyle(.plain)
            if let review { RecordPrompt(review, isMain: false, start: onRecord) }
        }
    }

    private var overview: some View {
        VStack(alignment: .leading, spacing: Space.m) {
            VStack(alignment: .leading, spacing: 2) {
                Text("Buổi gần nhất").font(.subheadline).foregroundStyle(Palette.faint)
                Text(card.title(showsTime: showsTime)).font(.title3.bold())
            }
            HStack(alignment: .center, spacing: Space.l) {
                words
                Spacer(minLength: 0)
                court
            }
            if let tally, !tally.isEmpty { SplitBar.kinds(tally) }
        }
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            if let count = card.strokeCount { BigNumber(value: "\(count)", unit: "cú") }
            if let facts = card.facts { Text(facts).font(.subheadline).foregroundStyle(Palette.faint) }
            if let status = SessionStatus(state) { StatusPill(status).padding(.top, Space.xs) }
        }
    }

    /// Left out for very large text, where the words need the room.
    @ViewBuilder private var court: some View {
        if let review, !typeSize.isAccessibilitySize {
            let map = CourtMap(review.items)
            if !map.spots.isEmpty { StrokeCourt(map: map).frame(width: 128).accessibilityHidden(true) }
        }
    }
}
