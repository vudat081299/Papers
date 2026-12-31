import SwiftUI

/// A share of the whole width.
@MainActor
struct ShareBar: View {
    let share: Double
    let color: Color
    var track = Palette.sunken
    var height: CGFloat = 10

    var body: some View {
        GeometryReader { proxy in
            Capsule().fill(color).frame(width: max(height, proxy.size.width * min(1, max(0, share)))).opacity(share > 0 ? 1 : 0)
        }
        .frame(height: height)
        .background(track, in: Capsule())
        .animation(.smooth, value: share)
        .accessibilityHidden(true)
    }
}
