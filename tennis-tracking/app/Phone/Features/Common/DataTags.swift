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
        if !(onlyMissing && sources.hasVideo) { tag(sources.hasVideo, "Video", DataSources.noVideo, "video") }
    }

    private func tag(_ isThere: Bool, _ name: String, _ missing: String, _ symbol: String) -> some View {
        CapsuleTag(text: isThere ? name : missing, symbol: isThere ? symbol : symbol + ".slash",
                   ink: isOnNight ? Palette.onNight : isThere ? Severity.good.ink : Palette.faint,
                   fill: isOnNight ? Palette.nightGlass : isThere ? Severity.good.fill : Palette.tile)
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
