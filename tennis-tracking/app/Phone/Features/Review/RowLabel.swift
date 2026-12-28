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
            Image(systemName: "chevron.right").font(.caption.weight(.bold)).foregroundStyle(Palette.faint).accessibilityHidden(true)
        }
        .font(.subheadline.weight(.semibold))
        .foregroundStyle(Palette.ink)
        .frame(minHeight: Touch.small)
        .contentShape(Rectangle())
    }
}

extension View {
    /// Keeps the 44 points of a button in the title row of a card without making the row taller.
    func tightInHeader() -> some View { modifier(TightInHeader()) }
}

private struct TightInHeader: ViewModifier {
    @Environment(\.dynamicTypeSize) private var typeSize

    func body(content: Content) -> some View {
        // Very large text fills the 44 points by itself.
        content.padding(.vertical, typeSize.isAccessibilitySize ? 0 : -Space.m)
    }
}
