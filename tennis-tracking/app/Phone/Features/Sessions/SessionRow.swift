import SwiftUI
import TennisCore

/// An earlier session, small enough to compare many.
@MainActor
struct SessionRow: View {
    let card: SessionCard
    let state: AnalysisState?
    let tally: [StrokeKind: Int]?
    let showsTime: Bool

    var body: some View {
        Card {
            VStack(alignment: .leading, spacing: Space.s) {
                HStack(alignment: .firstTextBaseline, spacing: Space.s) {
                    Text(card.title(showsTime: showsTime)).font(.headline)
                    Spacer(minLength: Space.s)
                    if !card.hasVideo { Image(systemName: "video.slash").font(.footnote).foregroundStyle(Palette.faint).accessibilityLabel("không có video") }
                    if let count = card.strokeCount { Text("\(count) cú").font(.headline.monospacedDigit()) }
                }
                if let facts = card.facts { Text(facts).font(.subheadline).foregroundStyle(Palette.faint) }
                if let tally, !tally.isEmpty { SplitBar.kinds(tally, height: 6).padding(.top, 2) }
                if let status = SessionStatus(state) { StatusPill(status) }
            }
        }
        .contentShape(Rectangle())
    }
}

extension SessionCard {
    func title(showsTime: Bool) -> String { showsTime ? "\(Format.day(date)), \(Format.time(date))" : Format.day(date) }

    /// Drill and length, as far as they are known.
    var facts: String? {
        let parts = [info.drill, videoSeconds > 0 ? Format.spokenDuration(videoSeconds) : nil].compactMap { $0 }
        return parts.isEmpty ? nil : parts.joined(separator: " · ")
    }
}
