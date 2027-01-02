import SwiftUI

/// One capsule for each device.
@MainActor
struct DataTags: View {
    let sources: DataSources
    /// In a list and on the top of a page only what is not there is worth a word.
    var onlyMissing = false
    var isOnNight = false

    var body: some View {
        ChipFlow { tags }
    }

    @ViewBuilder private var tags: some View {
        if !(onlyMissing && sources.hasWatch) { tag(sources.hasWatch, "Watch", DataSources.noWatch, "applewatch") }
        // Where the numbers come from also says why there is no film.
        if sources.isCopy { capsule(DataSources.copy, "icloud", isThere: false) } else if !(onlyMissing && sources.hasVideo) { tag(sources.hasVideo, "Video", DataSources.noVideo, "video") }
    }

    private func tag(_ isThere: Bool, _ name: String, _ missing: String, _ symbol: String) -> some View {
        capsule(isThere ? name : missing, isThere ? symbol : symbol + ".slash", isThere: isThere)
    }

    private func capsule(_ text: String, _ symbol: String, isThere: Bool) -> some View {
        CapsuleTag(text: text, symbol: symbol,
                   ink: isOnNight ? Palette.onNight : isThere ? Severity.good.ink : Palette.faint,
                   fill: isOnNight ? Palette.nightGlass : isThere ? Severity.good.fill : Palette.tile)
    }
}

/// Why a session from the web has no film and no buttons.
@MainActor
struct CopyNotice: View {
    var isFilmOnly = false

    var body: some View {
        Notice(.info, title: CopyWords.title, text: CopyWords.notice(isFilmOnly: isFilmOnly))
    }
}

/// What a session was recorded with, and the ways into it.
@MainActor
struct DataPart<Rows: View>: View {
    let sources: DataSources
    var isFirst = false
    @ViewBuilder let rows: Rows

    var body: some View {
        PagePart("Data", isFirst: isFirst) {
            DataTags(sources: sources)
            rows
        }
    }
}
