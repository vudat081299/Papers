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
    /// A row of a list in our colours. Its words stand clear of the round corners, which the system's own margin does not do.
    func cardRow(fill: Color = Palette.surface) -> some View {
        listRowInsets(.listWords)
            .listRowBackground(RoundedRectangle(cornerRadius: Radius.card, style: .continuous).fill(fill))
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

extension EdgeInsets {
    static let listWords = EdgeInsets(top: Space.s, leading: Space.l, bottom: Space.s, trailing: Space.m)
}

/// In a row of a list: a small bold sign close to its words. The list itself would draw it large and thin in a column of its own.
struct RowLabelStyle: LabelStyle {
    func makeBody(configuration: Configuration) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.xs) {
            configuration.icon.font(.caption2.weight(.heavy))
            configuration.title
        }
    }
}

extension LabelStyle where Self == RowLabelStyle {
    static var row: RowLabelStyle { RowLabelStyle() }
}
