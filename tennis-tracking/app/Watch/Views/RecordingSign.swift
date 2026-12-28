import SwiftUI

/// Beside the system's clock: the dot of a recording, or that the next page has something to say.
struct RecordingSign: View {
    let caution: Caution?

    var body: some View {
        Image(systemName: caution?.severity.symbol ?? "circle.fill")
            .imageScale(caution == nil ? .small : .medium)
            .font(.footnote)
            .foregroundStyle(caution?.severity.ink ?? Palette.danger)
            // The clock beside it does not grow either.
            .dynamicTypeSize(...DynamicTypeSize.xLarge)
            .accessibilityLabel(caution.map { "Đang ghi. \($0.title)" } ?? "Đang ghi")
    }
}

/// Whether the iPhone is there.
struct PhoneSign: View {
    let isThere: Bool

    var body: some View {
        Image(systemName: isThere ? "iphone" : "iphone.slash")
            .font(.footnote)
            .dynamicTypeSize(...DynamicTypeSize.xLarge)
            .foregroundStyle(isThere ? Palette.accent : Palette.faint)
    }
}
