import SwiftUI

/// The facts of one stroke next to each other, one below the other for large text.
@MainActor
struct StrokeFactRow: View {
    let facts: [StrokeFact]
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: Space.m))
            : AnyLayout(HStackLayout(alignment: .top, spacing: Space.m))
        Card {
            layout {
                ForEach(facts) { fact in
                    VStack(alignment: .leading, spacing: 2) {
                        Text(fact.value).font(.title3.weight(.semibold).monospacedDigit())
                        Text(fact.meaning).font(.footnote).foregroundStyle(Palette.faint)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .accessibilityElement(children: .combine)
                }
            }
        }
    }
}
