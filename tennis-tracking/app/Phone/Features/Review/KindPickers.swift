import SwiftUI
import TennisCore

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
                    Text(kind.shortTitle)
                }
                .accessibilityLabel(kind.title)
            }
        }
    }
}
