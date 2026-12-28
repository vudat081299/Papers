import SwiftUI
import TennisCore

/// How many strokes there are of each kind; each number opens them.
@MainActor
struct KindCounts: View {
    let items: [StrokeItem]
    let onOpen: (StrokeKind) -> Void

    var body: some View {
        let counts = Dictionary(grouping: items, by: \.kind).mapValues(\.count)
        ChipFlow(spacing: Space.xl) {
            ForEach(StrokeKind.occurring(in: items), id: \.self) { kind in
                Button { onOpen(kind) } label: {
                    VStack(alignment: .leading, spacing: 0) {
                        Text("\(counts[kind] ?? 0)").font(.title2.bold().monospacedDigit())
                        Text(kind.shortTitle.lowercased()).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
                    }
                    .frame(minHeight: Touch.small, alignment: .leading)
                    .contentShape(Rectangle())
                    .accessibilityElement(children: .combine)
                }
                .buttonStyle(.plain)
            }
        }
    }
}
