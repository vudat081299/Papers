import SwiftUI
import TennisCore

/// The stroke on screen: its kind and one line about it.
@MainActor
struct StrokeHeading<Trailing: View>: View {
    let item: StrokeItem
    let detail: String
    @ViewBuilder let trailing: Trailing

    var body: some View {
        SideBySide(alignment: .center) {
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: Space.s) {
                    Text(item.kind.title).font(.title2.bold())
                    if item.isMarked { Image(systemName: "flag.fill").font(.footnote).accessibilityLabel("đã đánh dấu") }
                }
                Text(detail).font(.footnote.monospacedDigit()).foregroundStyle(Palette.faint)
            }
            .accessibilityElement(children: .combine)
        } trailing: {
            trailing
        }
    }
}
