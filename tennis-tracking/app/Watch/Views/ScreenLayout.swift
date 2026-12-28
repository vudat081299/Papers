import SwiftUI

/// The same margins on every screen that draws to the edges. The right one leaves room for the dots of the pages.
enum ScreenLayout {
    static let side: CGFloat = 10
    static let bottom = Space.s
    /// The width the system's clock takes at the top right, and the start of a word beside the rounded corner.
    static let systemClock: CGFloat = 60
    static let corner: CGFloat = 14
}

extension View {
    /// A row of a list in our colours.
    func cardRow() -> some View {
        listRowBackground(RoundedRectangle(cornerRadius: Radius.card, style: .continuous).fill(Palette.surface)
            .overlay { RoundedRectangle(cornerRadius: Radius.card, style: .continuous).strokeBorder(Palette.line, lineWidth: 1) })
    }

    /// Uses the whole screen below the clock.
    func fillsScreen() -> some View {
        padding(.horizontal, ScreenLayout.side)
            .padding(.bottom, ScreenLayout.bottom)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .ignoresSafeArea(.container, edges: [.horizontal, .bottom])
    }

    /// Puts `title` in the empty strip left of the system's clock.
    func besideClock<Title: View>(@ViewBuilder _ title: @escaping () -> Title) -> some View {
        overlay(alignment: .top) {
            GeometryReader { proxy in
                title()
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.leading, ScreenLayout.corner)
                    .padding(.trailing, ScreenLayout.systemClock)
                    .frame(height: proxy.safeAreaInsets.top)
                    .offset(y: -proxy.safeAreaInsets.top)
            }
        }
    }
}
