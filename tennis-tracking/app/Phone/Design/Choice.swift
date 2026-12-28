import SwiftUI

/// One of a few short answers: segments in our colours, or chips for very large text.
@MainActor
struct Choice<Value: Hashable>: View {
    struct Option: Identifiable {
        let id: Value
        let name: String
    }

    let title: String
    let options: [Option]
    @Binding var selection: Value
    @Environment(\.dynamicTypeSize) private var typeSize

    init(_ title: String, _ options: [(Value, String)], selection: Binding<Value>) {
        self.title = title
        self.options = options.map { Option(id: $0.0, name: $0.1) }
        _selection = selection
    }

    var body: some View {
        if typeSize.isAccessibilitySize { chips } else { segments }
    }

    private var segments: some View {
        HStack(spacing: 2) {
            ForEach(options) { option in
                let isOn = option.id == selection
                let shape = RoundedRectangle(cornerRadius: Radius.button - 2, style: .continuous)
                Button { selection = option.id } label: {
                    Text(option.name)
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(isOn ? Palette.ink : Palette.faint)
                        .lineLimit(1)
                        .padding(.horizontal, Space.m)
                        .frame(maxWidth: .infinity, minHeight: 36)
                        .background(isOn ? Palette.pill : .clear, in: shape)
                        .overlay { shape.strokeBorder(isOn ? Palette.line : .clear, lineWidth: 1) }
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(isOn ? .isSelected : [])
            }
        }
        .padding(2)
        .background(Palette.sunken, in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(title)
    }

    private var chips: some View {
        HStack(spacing: Space.s) {
            ForEach(options) { option in
                Chip(isOn: option.id == selection, rest: Palette.sunken) { selection = option.id } label: { Text(option.name) }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(title)
    }
}

/// A number changed by one at a time.
@MainActor
struct CountStepper: View {
    let title: String
    @Binding var value: Int
    let range: ClosedRange<Int>

    init(_ title: String, value: Binding<Int>, in range: ClosedRange<Int>) {
        self.title = title
        self.range = range
        _value = value
    }

    var body: some View {
        HStack(spacing: Space.s) {
            Text(title).monospacedDigit()
            Spacer(minLength: Space.s)
            key("minus", value - 1)
            key("plus", value + 1)
        }
        .frame(minHeight: Touch.small)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(title)
        .accessibilityAdjustableAction { change(to: value + ($0 == .increment ? 1 : -1)) }
    }

    private func key(_ symbol: String, _ next: Int) -> some View {
        Button { change(to: next) } label: {
            Image(systemName: symbol)
                .font(.subheadline.weight(.bold))
                .foregroundStyle(range.contains(next) ? Palette.ink : Palette.outline)
                .frame(width: Touch.small, height: 36)
                .cardSurface(edge: Palette.outline)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .buttonRepeatBehavior(.enabled)
        .disabled(!range.contains(next))
    }

    private func change(to next: Int) { value = min(range.upperBound, max(range.lowerBound, next)) }
}
