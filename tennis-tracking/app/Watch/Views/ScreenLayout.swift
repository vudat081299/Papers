import SwiftUI
import WatchKit

/// The same margins on every screen that draws to the edges.
enum ScreenLayout {
    static let side: CGFloat = 10
    static let bottom = Space.s
    /// The start of a sign beside the rounded corner.
    static let corner: CGFloat = 22
    /// Large things are drawn for the 46 mm Watch and get smaller with the screen; small text keeps its size.
    @MainActor static let scale: CGFloat = min(1, WKInterfaceDevice.current().screenBounds.width / 208)
}

extension View {
    /// A row of a list in our colours.
    func cardRow() -> some View {
        listRowBackground(RoundedRectangle(cornerRadius: Radius.card, style: .continuous).fill(Palette.surface))
    }

    /// A row whose content brings its own ground.
    func bareRow() -> some View { listRowInsets(EdgeInsets()).listRowBackground(Color.clear) }

    /// Uses the whole screen below the clock.
    func fillsScreen() -> some View {
        padding(.horizontal, ScreenLayout.side)
            .padding(.bottom, ScreenLayout.bottom)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .ignoresSafeArea(.container, edges: [.horizontal, .bottom])
    }

    /// Puts a small sign in the empty strip left of the system's clock.
    func besideClock<Sign: View>(@ViewBuilder _ sign: @escaping () -> Sign) -> some View {
        overlay(alignment: .top) {
            GeometryReader { proxy in
                sign()
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.leading, ScreenLayout.corner)
                    .frame(height: proxy.safeAreaInsets.top)
                    .offset(y: -proxy.safeAreaInsets.top)
            }
        }
    }
}
