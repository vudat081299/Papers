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
    /// `nil` when nobody is signed in.
    var cloud: CloudMark?
    @Environment(\.dynamicTypeSize) private var typeSize
    private static let pictureWidth: CGFloat = 64

    var body: some View {
        Group {
            if typeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: Space.xs) {
                    picture
                    TwoLines(title, card.facts)
                    if let cloud {
                        (Text(Image(systemName: cloud.symbol)) + Text(cloud.remark.map { " " + $0 } ?? "")).smallPrint().accessibilityLabel(cloud.text)
                    }
                    numbers
                    tags
                }
                .groupRow(vertical: Space.m)
            } else {
                HStack(alignment: .top, spacing: Space.m) {
                    picture
                    VStack(alignment: .leading, spacing: 2) {
                        words
                        tags.padding(.top, 6)
                    }
                }
                .groupRow(after: Self.pictureWidth + Space.m, vertical: Space.m)
            }
        }
        .foregroundStyle(Palette.ink)
    }

    private var title: String { card.title(showsTime: showsTime) }

    private var picture: some View {
        Group {
            // Away from the start, where the player still walks to the baseline.
            if let videoURL { VideoThumbnail(url: videoURL, second: card.videoSeconds / 3) } else { CourtGlyph() }
        }
        .frame(width: Self.pictureWidth, height: 42)
        .roundedPicture(small: true)
    }

    /// Two lines, each with its number at the end, so that a long day only meets a short number.
    private var words: some View {
        VStack(spacing: 2) {
            HStack(alignment: .firstTextBaseline, spacing: Space.s) {
                Text(title).lineLimit(1).minimumScaleFactor(0.8)
                Spacer(minLength: 0)
                if let count { Text(count).monospacedDigit().fixedSize() }
            }
            .font(.headline)
            // A long drill beside its result: the result goes below, nothing is cut off.
            SideBySide {
                facts
            } trailing: {
                if let result { Text(result).accessibilityLabel(spokenResult ?? result) }
            }
            .smallPrint()
        }
    }

    /// One text, so that the cloud stands on the line of the words.
    private var facts: some View {
        let words = card.facts ?? " "
        guard let cloud else { return Text(words).accessibilityLabel(words) }
        return (Text(Image(systemName: cloud.symbol)) + Text(" " + words)).accessibilityLabel([cloud.text, card.facts].compactMap { $0 }.joined(separator: ", "))
    }

    private var numbers: some View {
        VStack(alignment: .leading, spacing: 2) {
            if let count { Text(count).font(.headline.monospacedDigit()) }
            if let result { Text(result).smallPrint().accessibilityLabel(spokenResult ?? result) }
        }
    }

    private var count: String? {
        if card.isFilmOnly { return card.playSeconds.map { Format.spokenDuration($0) } }
        return card.strokeCount.map { "\($0) cú" }
    }

    private var result: String? { card.isFilmOnly ? card.playSeconds.map { _ in "có bóng" } : digest?.text }
    private var spokenResult: String? { card.isFilmOnly ? nil : digest?.spoken }

    /// What the session was recorded without, and what it waits for.
    @ViewBuilder private var tags: some View {
        let status = SessionStatus(state)
        if status != nil || !card.sources.isComplete {
            // On one line while they fit.
            ChipFlow(spacing: 6) {
                if !card.sources.isComplete { DataTags(sources: card.sources, onlyMissing: true) }
                if let status { StatusPill(status) }
            }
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
