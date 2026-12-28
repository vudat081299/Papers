import SwiftUI
import TennisCore

/// The stroke on screen: its mark, its kind and one line about it.
@MainActor
struct StrokeHeading<Trailing: View>: View {
    let item: StrokeItem
    let detail: String
    @ViewBuilder let trailing: Trailing
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: 0)) : AnyLayout(HStackLayout(spacing: Space.m))
        layout {
            HStack(spacing: Space.s) {
                KindMark(item.kind, side: 18).frame(width: 28)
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

/// The kinds a stroke can be changed to.
@MainActor
struct KindMenu: View {
    let title: String
    var current: StrokeKind?
    /// Adds "Không phải cú đánh".
    var onReject: (() -> Void)?
    let onPick: (StrokeKind) -> Void

    var body: some View {
        Menu {
            ForEach(StrokeKind.playable, id: \.self) { kind in
                Button(kind.title, systemImage: kind == current ? "checkmark" : kind.symbol) { onPick(kind) }
            }
            if let onReject { Button("Không phải cú đánh", systemImage: "nosign", role: .destructive, action: onReject) }
        } label: {
            HStack(spacing: Space.xs) {
                Text(title)
                Image(systemName: "chevron.down").font(.caption.weight(.bold)).accessibilityHidden(true)
            }
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(Palette.accent)
            .frame(minWidth: Touch.small, minHeight: Touch.small, alignment: .trailing)
            .contentShape(Rectangle())
        }
    }
}

/// The five kinds side by side, for a stroke that the app could not name.
@MainActor
struct KindChips: View {
    var selected: StrokeKind?
    let onPick: (StrokeKind) -> Void

    var body: some View {
        ChipFlow {
            ForEach(StrokeKind.playable, id: \.self) { kind in
                let isOn = kind == selected
                Chip(isOn: isOn) { onPick(kind) } label: {
                    KindShape(kind: kind).fill(isOn ? Palette.onAccent : kind.color).frame(width: 12, height: 12)
                    Text(kind.title)
                }
            }
        }
    }
}
