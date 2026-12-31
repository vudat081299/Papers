import SwiftUI

/// One line of a card that opens another screen.
@MainActor
struct RowLabel: View {
    let title: String
    let symbol: String
    var tint: Color = Palette.accent

    init(_ title: String, symbol: String, tint: Color = Palette.accent) {
        self.title = title
        self.symbol = symbol
        self.tint = tint
    }

    var body: some View {
        HStack(spacing: Space.s) {
            Image(systemName: symbol).foregroundStyle(tint).accessibilityHidden(true)
            Text(title)
            Spacer(minLength: Space.s)
            RowArrow()
        }
        .font(.subheadline.weight(.semibold))
        .foregroundStyle(Palette.ink)
        .frame(minHeight: Touch.small)
        .contentShape(Rectangle())
    }
}
