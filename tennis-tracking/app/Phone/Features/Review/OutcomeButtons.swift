import SwiftUI
import TennisCore

@MainActor
struct OutcomeButtons: View {
    let selected: ShotOutcome?
    let onTap: (ShotOutcome) -> Void
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        // Four across is too narrow for large text.
        let columns = Array(repeating: GridItem(.flexible(), spacing: 8), count: typeSize.isAccessibilitySize ? 2 : 4)
        LazyVGrid(columns: columns, spacing: 8) {
            ForEach(ShotOutcome.buttons, id: \.self) { outcome in
                let isOn = selected == outcome
                Button { onTap(outcome) } label: {
                    VStack(spacing: 4) {
                        Image(systemName: outcome.symbol).font(.title3.weight(.semibold))
                        Text(outcome.title).font(.subheadline.weight(.semibold)).lineLimit(1).minimumScaleFactor(0.7)
                    }
                    .frame(maxWidth: .infinity, minHeight: 60)
                    .foregroundStyle(isOn ? Color.white : Theme.color(outcome))
                    .background(isOn ? Theme.color(outcome) : Theme.color(outcome).opacity(0.14), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Kết quả: \(outcome.title)")
                .accessibilityAddTraits(isOn ? .isSelected : [])
            }
        }
    }
}
