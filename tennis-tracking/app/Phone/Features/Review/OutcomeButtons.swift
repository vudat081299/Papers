import SwiftUI
import TennisCore

/// In, out, net, not clear.
@MainActor
struct OutcomeButtons: View {
    enum Arrangement {
        /// Two by two, for the thumb. They grow with the room they get.
        case grid
        /// One row among other things.
        case row
        /// One above the other, beside a picture.
        case column
    }

    let arrangement: Arrangement
    let selected: ShotOutcome?
    let onTap: (ShotOutcome) -> Void
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(spacing: gap) {
            ForEach(rows, id: \.self) { row in
                HStack(spacing: gap) { ForEach(row, id: \.self) { button($0) } }
            }
        }
        // Larger, "Không rõ" has no room in half the width.
        .dynamicTypeSize(...DynamicTypeSize.accessibility2)
    }

    private var rows: [[ShotOutcome]] {
        let all = ShotOutcome.buttons
        return stride(from: 0, to: all.count, by: columns).map { Array(all[$0..<min($0 + columns, all.count)]) }
    }

    private var columns: Int {
        switch arrangement {
        case .grid: return 2
        // Four across is too narrow for large text.
        case .row: return typeSize.isAccessibilitySize ? 2 : 4
        case .column: return 1
        }
    }

    private var heights: ClosedRange<CGFloat> {
        switch arrangement {
        // A sign above a large word.
        case .grid: return typeSize.isAccessibilitySize ? 112...132 : 64...98
        case .row: return 72...72
        case .column: return 48...56
        }
    }

    private var gap: CGFloat { arrangement == .grid ? 10 : Space.s }

    private func button(_ outcome: ShotOutcome) -> some View {
        let isOn = selected == outcome
        return Button { onTap(outcome) } label: { face(outcome) }
            .buttonStyle(TileButtonStyle(isOn: isOn, heights: heights, radius: arrangement == .grid ? Radius.tile : Radius.button))
            .accessibilityLabel("Kết quả: \(outcome.title)")
            .accessibilityAddTraits(isOn ? .isSelected : [])
    }

    @ViewBuilder private func face(_ outcome: ShotOutcome) -> some View {
        let symbol = Image(systemName: outcome.symbol).accessibilityHidden(true)
        let name = Text(outcome.title).lineLimit(1).minimumScaleFactor(0.6)
        switch arrangement {
        case .grid: VStack(spacing: Space.s) { symbol.font(.title2.bold()); name.font(.headline) }
        case .row: VStack(spacing: 6) { symbol.font(.headline); name.font(.subheadline.weight(.semibold)) }
        case .column: HStack(spacing: Space.s) { symbol; name; Spacer(minLength: 0) }.font(.subheadline.weight(.semibold))
        }
    }
}

private struct TileButtonStyle: ButtonStyle {
    let isOn: Bool
    let heights: ClosedRange<CGFloat>
    let radius: CGFloat

    func makeBody(configuration: Configuration) -> some View {
        let isLit = isOn || configuration.isPressed
        configuration.label
            .foregroundStyle(isLit ? Palette.onAccent : Palette.ink)
            .padding(.horizontal, Space.s)
            .padding(.vertical, 6)
            .frame(maxWidth: .infinity, minHeight: heights.lowerBound, idealHeight: heights.lowerBound, maxHeight: heights.upperBound)
            .background(isLit ? Palette.accent : Palette.tile, in: RoundedRectangle(cornerRadius: radius, style: .continuous))
            .contentShape(Rectangle())
    }
}
