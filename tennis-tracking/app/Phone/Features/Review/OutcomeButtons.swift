import SwiftUI
import TennisCore

/// In, net, out, not clear. The one chosen has a coloured edge and ground.
@MainActor
struct OutcomeButtons: View {
    enum Arrangement {
        /// Two by two, for the thumb.
        case grid(height: CGFloat)
        /// One row among other things.
        case row
        /// One above the other, on top of a picture.
        case column
    }

    let arrangement: Arrangement
    let selected: ShotOutcome?
    let onTap: (ShotOutcome) -> Void
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: Space.s), count: columns), spacing: Space.s) {
            ForEach(ShotOutcome.buttons, id: \.self) { outcome in
                Button { onTap(outcome) } label: { face(outcome) }
                    .buttonStyle(OutcomeButtonStyle(outcome: outcome, isOn: selected == outcome, height: height, isOnPicture: isOnPicture))
                    .accessibilityLabel("Kết quả: \(outcome.title)")
                    .accessibilityAddTraits(selected == outcome ? .isSelected : [])
            }
        }
    }

    private var columns: Int {
        switch arrangement {
        case .grid: return 2
        // Four across is too narrow for large text.
        case .row: return typeSize.isAccessibilitySize ? 2 : 4
        case .column: return 1
        }
    }

    private var height: CGFloat {
        switch arrangement {
        case .grid(let height): return height
        case .row: return 72
        case .column: return 48
        }
    }

    private var isOnPicture: Bool { if case .column = arrangement { return true } else { return false } }

    @ViewBuilder private func face(_ outcome: ShotOutcome) -> some View {
        switch arrangement {
        case .grid:
            HStack(spacing: Space.s) { symbol(outcome); name(outcome) }.font(.title3.bold())
                // Larger, "Không rõ" has no room beside its sign.
                .dynamicTypeSize(...DynamicTypeSize.accessibility1)
        case .row:
            VStack(spacing: 6) { symbol(outcome).font(.title3.bold()); name(outcome).font(.subheadline.weight(.semibold)) }
        case .column:
            HStack(spacing: Space.s) { symbol(outcome); name(outcome); Spacer(minLength: 0) }.font(.subheadline.bold())
        }
    }

    private func symbol(_ outcome: ShotOutcome) -> some View { Image(systemName: outcome.symbol).foregroundStyle(outcome.ink).accessibilityHidden(true) }
    private func name(_ outcome: ShotOutcome) -> some View { Text(outcome.title).lineLimit(1).minimumScaleFactor(0.6) }
}

private struct OutcomeButtonStyle: ButtonStyle {
    let outcome: ShotOutcome
    let isOn: Bool
    let height: CGFloat
    /// The picture behind it shows through.
    let isOnPicture: Bool

    func makeBody(configuration: Configuration) -> some View {
        let shape = RoundedRectangle(cornerRadius: Radius.button, style: .continuous)
        let isLit = isOn || configuration.isPressed
        configuration.label
            .foregroundStyle(isLit ? outcome.ink : Palette.ink)
            .padding(.horizontal, Space.s)
            .padding(.vertical, 6)
            .frame(maxWidth: .infinity, minHeight: height)
            .background(isLit ? outcome.ink.opacity(0.14) : .clear, in: shape)
            .background(Palette.surface.opacity(isOnPicture ? 0.8 : 1), in: shape)
            .overlay { shape.strokeBorder(isLit ? outcome.ink : Palette.outline, lineWidth: isLit ? 2 : 1) }
            .contentShape(Rectangle())
    }
}
