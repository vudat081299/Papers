import SwiftUI
import TennisCore

/// An earlier session, small enough to compare many. The rows together are one card, drawn by the list.
@MainActor
struct SessionRow: View {
    let card: SessionCard
    let state: AnalysisState?
    let tally: [StrokeKind: Int]?
    let showsTime: Bool

    var body: some View {
        HStack(spacing: Space.m) {
            VStack(alignment: .leading, spacing: Space.xs) {
                SideBySide { Text(card.title(showsTime: showsTime)).font(.headline) } trailing: { count }
                if let facts = card.facts { Text(facts).font(.subheadline).foregroundStyle(Palette.faint) }
                if let tally, !tally.isEmpty { SplitBar.kinds(tally, height: 6).padding(.top, Space.xs) }
                if let status = SessionStatus(state) { StatusPill(status).padding(.top, Space.xs) }
            }
            Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Palette.faint).accessibilityHidden(true)
        }
        .foregroundStyle(Palette.ink)
        .padding(.vertical, Space.m)
        .contentShape(Rectangle())
    }

    private var count: some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.s) {
            if !card.hasVideo { Image(systemName: "video.slash").font(.footnote).foregroundStyle(Palette.faint).accessibilityLabel("không có video") }
            if let count = card.strokeCount { Text("\(count) cú").font(.headline.monospacedDigit()) }
        }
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
