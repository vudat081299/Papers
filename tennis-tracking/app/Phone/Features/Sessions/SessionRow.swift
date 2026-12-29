import SwiftUI
import TennisCore

/// An earlier session, small enough to compare many.
@MainActor
struct SessionRow: View {
    let card: SessionCard
    let state: AnalysisState?
    let digest: SessionDigest?
    /// `nil` without a film.
    let videoURL: URL?
    let showsTime: Bool
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(alignment: .leading, spacing: Space.s) {
            if typeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: Space.xs) { picture; words; numbers(.leading) }
            } else {
                HStack(spacing: Space.m) { picture; words; numbers(.trailing) }
            }
            if let status = SessionStatus(state) { StatusPill(status) }
        }
        .foregroundStyle(Palette.ink)
        .padding(.vertical, Space.s)
        .frame(maxWidth: .infinity, alignment: .leading)
        .overlay(alignment: .top) { Hairline() }
        .contentShape(Rectangle())
    }

    private var picture: some View {
        Group {
            // Away from the start, where the player still walks to the baseline.
            if let videoURL { VideoThumbnail(url: videoURL, second: card.videoSeconds / 3) } else { CourtGlyph() }
        }
        .frame(width: 78, height: 46)
        .clipShape(RoundedRectangle(cornerRadius: Radius.picture, style: .continuous))
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(card.title(showsTime: showsTime)).font(.headline)
            if let facts = card.facts { Text(facts).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint) }
        }
        .multilineTextAlignment(.leading)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func numbers(_ alignment: HorizontalAlignment) -> some View {
        VStack(alignment: alignment, spacing: 2) {
            if let count = card.strokeCount { Text("\(count) cú").font(.headline.monospacedDigit()) }
            if card.isFilmOnly, let seconds = card.playSeconds {
                Text(Format.spokenDuration(seconds)).font(.headline.monospacedDigit())
                Text("có bóng").font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
            }
            if let text = digest?.text {
                Text(text).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint).accessibilityLabel(digest?.spoken ?? text)
            }
        }
        .fixedSize()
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
