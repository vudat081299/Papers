import SwiftUI

/// The sign of a button in the navigation bar of a page with a dark top.
@MainActor
struct BarIcon: View {
    let symbol: String

    init(_ symbol: String) { self.symbol = symbol }

    var body: some View {
        Image(systemName: symbol)
            .font(.subheadline.weight(.bold))
            .foregroundStyle(Palette.onNight)
            .frame(width: 36, height: 36)
            .background(Palette.nightGlass, in: Circle())
            .frame(minWidth: Touch.small, minHeight: Touch.small)
            .contentShape(Rectangle())
    }
}
