import SwiftUI

/// A picture on a dark ground that stays in place, and the round page below it. The page scrolls by itself, so the picture is never out of sight.
@MainActor
struct PictureStage<Picture: View, Page: View>: View {
    /// Reaches `Radius.page` under the page.
    @ViewBuilder let picture: Picture
    @ViewBuilder let page: Page

    var body: some View {
        VStack(spacing: -Radius.page) {
            picture
                .foregroundStyle(Palette.onNight)
                .environment(\.colorScheme, .dark)
                .frame(maxWidth: .infinity)
                // The page takes what is left, instead of half of the height.
                .layoutPriority(1)
            page
                .foregroundStyle(Palette.ink)
                .tint(Palette.accent)
                .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
                .background {
                    UnevenRoundedRectangle(topLeadingRadius: Radius.page, topTrailingRadius: Radius.page, style: .continuous)
                        .fill(Palette.background).ignoresSafeArea(edges: [.bottom, .horizontal])
                }
        }
        .background(Palette.scrim.ignoresSafeArea())
    }
}
