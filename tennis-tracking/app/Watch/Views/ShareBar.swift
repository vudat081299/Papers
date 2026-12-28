import SwiftUI

/// How much of a transfer is done.
struct ShareBar: View {
    let share: Double

    var body: some View {
        Capsule().fill(Palette.outline)
            .overlay(alignment: .leading) {
                GeometryReader { proxy in
                    Capsule().fill(Palette.accent).frame(width: proxy.size.width * share)
                }
            }
            .frame(height: 5)
            .animation(.smooth, value: share)
            .accessibilityHidden(true)
    }
}
