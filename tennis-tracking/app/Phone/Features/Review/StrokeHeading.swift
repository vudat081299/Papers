import SwiftUI
import TennisCore

/// The stroke on screen: its mark, its kind and one line about it.
@MainActor
struct StrokeHeading<Trailing: View>: View {
    let item: StrokeItem
    let detail: String
    @ViewBuilder let trailing: Trailing
    @Environment(\.dynamicTypeSize) private var typeSize
    @ScaledMetric(relativeTo: .body) private var markWidth: CGFloat = 28

    var body: some View {
        let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: 0)) : AnyLayout(HStackLayout(spacing: Space.m))
        layout {
            HStack(spacing: Space.s) {
                KindMark(item.kind, side: 18).frame(width: markWidth)
                VStack(alignment: .leading, spacing: 2) {
                    HStack(spacing: Space.s) {
                        Text(item.kind.title).font(.title3.bold())
                        if item.isMarked { Image(systemName: "flag.fill").font(.footnote).accessibilityLabel("đã đánh dấu") }
                    }
                    Text(detail).font(.subheadline.monospacedDigit()).foregroundStyle(Palette.faint)
                }
            }
            .accessibilityElement(children: .combine)
            .frame(maxWidth: .infinity, alignment: .leading)
            trailing
        }
        .foregroundStyle(Palette.ink)
    }
}

extension StrokeHeading where Trailing == EmptyView {
    init(item: StrokeItem, detail: String) { self.init(item: item, detail: detail) { EmptyView() } }
}
