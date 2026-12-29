import SwiftUI

/// One line for each group: its name, a bar as long as its share of misses, the numbers.
@MainActor
struct MissRows: View {
    let rates: [MissRate]

    var body: some View { VStack(alignment: .leading, spacing: Space.m) { ForEach(rates) { row($0) } } }

    @ViewBuilder private func row(_ rate: MissRate) -> some View {
        if let route = rate.route {
            NavigationLink(value: route) { face(rate, opens: true) }.buttonStyle(.plain).accessibilityHint("Mở các cú hỏng")
        } else {
            face(rate, opens: false)
        }
    }

    private func face(_ rate: MissRate, opens: Bool) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            SideBySide {
                Text(rate.title).font(.subheadline.weight(.medium))
            } trailing: {
                HStack(spacing: Space.xs) {
                    Text(rate.text).font(.subheadline.weight(.semibold).monospacedDigit()).foregroundStyle(rate.share == nil ? Palette.faint : Palette.ink)
                    if opens { Image(systemName: "chevron.right").font(.caption.weight(.bold)).foregroundStyle(Palette.faint) }
                }
            }
            // Without a bar nobody compares two strokes with twenty.
            if let share = rate.share { ShareBar(share: share, color: Palette.coral, height: 8) }
        }
        .contentShape(Rectangle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(rate.title): hỏng \(rate.text)")
    }
}
