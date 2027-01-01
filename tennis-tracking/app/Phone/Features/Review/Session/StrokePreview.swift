import SwiftUI
import TennisCore

/// One stroke of the court, small: its picture, when it was hit and what became of it. A tap opens it.
@MainActor
struct StrokePreview: View {
    struct Film {
        let url: URL
        /// Of the stroke, from the start of the movie.
        let second: Double
    }

    let item: StrokeItem
    let film: Film?
    let onOpen: () -> Void

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: Radius.court, style: .continuous)
        Button(action: onOpen) {
            picture
                .overlay(alignment: .bottom) { words }
                .roundedPicture()
                .overlay { shape.strokeBorder(.white, lineWidth: 2) }
                .contentShape(shape)
        }
        .buttonStyle(.plain)
        .dynamicTypeSize(...DynamicTypeSize.xLarge)
        .accessibilityLabel("Mở cú \(item.courtLabel)")
    }

    @ViewBuilder private var picture: some View {
        if let film { VideoThumbnail(url: film.url, second: film.second) } else {
            Palette.nightEdge.overlay { Image(systemName: "video.slash").font(.title3).foregroundStyle(Palette.onNightFaint).accessibilityHidden(true) }
        }
    }

    private var words: some View {
        HStack(spacing: Space.xs) {
            Image(systemName: film == nil ? "chevron.right" : "play.fill").font(.footnote)
            Text(Format.clock(item.minute * 60)).monospacedDigit()
            Spacer(minLength: Space.xs)
            Text(item.outcome?.title ?? "Chưa chấm").font(.footnote.weight(.semibold))
                .foregroundStyle(isMiss ? Palette.onNightCoral : item.outcome == .in ? Palette.nightInk : Palette.onNight)
                .padding(.horizontal, 9).padding(.vertical, 2)
                .background(isMiss ? Palette.nightCoral : item.outcome == .in ? Palette.nightJade : Palette.scrim.opacity(0.7), in: Capsule())
        }
        .font(.subheadline.weight(.semibold))
        .foregroundStyle(.white)
        .padding(.horizontal, Space.m)
        .padding(.top, Space.xl)
        .padding(.bottom, Space.s)
        .background(LinearGradient(colors: [Palette.scrim.opacity(0), Palette.scrim.opacity(0.75)], startPoint: .top, endPoint: .bottom))
    }

    private var isMiss: Bool { item.outcome?.isMiss == true }
}
