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
    private static let picture = CGSize(width: 64, height: 48)

    var body: some View {
        Group {
            if typeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: Space.xs) {
                    picture
                    Text(title).rowName()
                    if let count { Text(count).monospacedDigit() }
                    if let facts { Text(facts).smallPrint() }
                    marks
                    remark
                }
                .groupRow(vertical: Space.m)
            } else {
                HStack(spacing: Space.m) {
                    picture
                    words
                }
                .groupRow(after: Self.picture.width + Space.m, vertical: Space.m)
            }
        }
        .foregroundStyle(Palette.ink)
    }

    private var title: String { card.title(showsTime: false) }

    /// The hour stands here, so that every day is written in one size.
    private var facts: String? {
        let parts = [showsTime ? Format.time(card.date) : nil, card.facts].compactMap { $0 }
        return parts.isEmpty ? nil : parts.joined(separator: " · ")
    }

    private var picture: some View {
        Group {
            // Away from the start, where the player still walks to the baseline.
            if let videoURL { VideoThumbnail(url: videoURL, second: card.videoSeconds / 3) } else { CourtGlyph() }
        }
        .frame(width: Self.picture.width, height: Self.picture.height)
        .roundedPicture(small: true)
    }

    /// The same three lines in every row: day and number, drill and length, then the one thing worth saying, with the marks at its end.
    private var words: some View {
        VStack(alignment: .leading, spacing: 2) {
            HStack(alignment: .firstTextBaseline, spacing: Space.s) {
                // Smaller only where a small phone leaves no room: a text that may shrink does so on iOS 26 even with room to spare.
                ViewThatFits(in: .horizontal) {
                    Text(title).rowName().lineLimit(1)
                    Text(title).rowName().lineLimit(1).minimumScaleFactor(0.7)
                }
                .layoutPriority(1)
                Spacer(minLength: 0)
                if let count { Text(count).monospacedDigit().foregroundStyle(Palette.faint).fixedSize() }
            }
            if let facts { Text(facts).smallPrint() }
            HStack(alignment: .firstTextBaseline, spacing: Space.s) {
                remark
                Spacer(minLength: 0)
                marks
            }
        }
    }

    private var count: String? { card.isFilmOnly ? nil : card.strokeCount.map { "\($0) cú" } }

    /// What it was recorded without or that it came from the web, and whether it is on the web.
    private var marks: some View {
        HStack(spacing: 6) {
            if !card.sources.hasWatch { Image(systemName: "applewatch.slash").accessibilityLabel(DataSources.noWatch) }
            if card.isCopy { Image(systemName: "icloud.and.arrow.down").accessibilityLabel(DataSources.copy) }
            else if !card.sources.hasVideo { Image(systemName: "video.slash").accessibilityLabel(DataSources.noVideo) }
            if let cloud { Image(systemName: cloud.symbol).accessibilityLabel(cloud.text) }
        }
        .font(.footnote.weight(.semibold))
        .foregroundStyle(Palette.faint)
        .fixedSize()
    }

    /// What it waits for, otherwise its result.
    @ViewBuilder private var remark: some View {
        if let status = SessionStatus(state) {
            (Text(Image(systemName: status.symbol)) + Text(" " + status.text)).font(.footnote.weight(.semibold)).foregroundStyle(status.severity.ink)
                .accessibilityLabel(status.text)
        } else if card.isFilmOnly {
            if let seconds = card.playSeconds { Text(Format.spokenDuration(seconds) + " có bóng").smallPrint() }
        } else if let text = digest?.text {
            Text(text.prefix(1).uppercased() + text.dropFirst()).smallPrint().accessibilityLabel(digest?.spoken ?? text)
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
