import SwiftUI

/// At the end of a row that opens another page.
@MainActor
struct RowArrow: View {
    var ink = Palette.faint

    var body: some View { Image(systemName: "chevron.right").font(.footnote.weight(.bold)).foregroundStyle(ink).accessibilityHidden(true) }
}

/// Behind words that open a menu or unfold.
@MainActor
struct MenuArrow: View {
    var body: some View { Image(systemName: "chevron.down").font(.caption.weight(.bold)).accessibilityHidden(true) }
}
