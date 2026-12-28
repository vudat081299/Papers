import SwiftUI

/// Two large cards: a choice of shot works at once, a new movement needs weeks.
@MainActor
struct ChangePicker: View {
    @Binding var change: Trial.Change?
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(spacing: Space.m)) : AnyLayout(HStackLayout(spacing: Space.m))
        VStack(alignment: .leading, spacing: Space.m) {
            Text("Bạn muốn đổi gì?").font(.title2.bold()).foregroundStyle(Palette.ink).accessibilityAddTraits(.isHeader)
            layout { ForEach(Trial.Change.allCases, id: \.self) { card($0) } }
                // Both cards as tall as the taller one.
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .sensoryFeedback(.selection, trigger: change)
    }

    private func card(_ kind: Trial.Change) -> some View {
        let isOn = change == kind
        let shape = RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
        return Button { change = kind } label: {
            VStack(alignment: .leading, spacing: Space.s) {
                HStack(alignment: .top) {
                    Image(systemName: kind == .tactic ? "scope" : "figure.tennis").font(.largeTitle).foregroundStyle(Palette.accent)
                    Spacer(minLength: 0)
                    Image(systemName: isOn ? "checkmark.circle.fill" : "circle").font(.title3).foregroundStyle(isOn ? Palette.accent : Palette.faint)
                }
                .accessibilityHidden(true)
                Text(kind.title).font(.headline).foregroundStyle(Palette.ink)
                Text(kind.detail).font(.footnote).foregroundStyle(Palette.faint)
            }
            .multilineTextAlignment(.leading)
            .padding(Space.l)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
            .background(Palette.surface, in: shape)
            .overlay { if isOn { shape.strokeBorder(Palette.accent, lineWidth: 2) } }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }
}
