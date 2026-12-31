import SwiftUI

extension View {
    /// Every switch: green when on, and tall enough for a finger. It is drawn a little wider than its frame, which a scroll view cuts off.
    func switchLook() -> some View { tint(Palette.good).padding(.trailing, Space.xs).frame(minHeight: Touch.small) }
}

/// One of a few short answers: segments in our colours, or chips for very large text.
@MainActor
struct Choice<Value: Hashable>: View {
    let title: String
    let options: [SegmentBar<Value>.Option]
    @Binding var selection: Value
    @Environment(\.dynamicTypeSize) private var typeSize

    init(_ title: String, _ options: [(Value, String)], selection: Binding<Value>) {
        self.title = title
        self.options = options.map { .init(id: $0.0, name: $0.1) }
        _selection = selection
    }

    var body: some View {
        if typeSize.isAccessibilitySize { chips } else { SegmentBar(title: title, options: options, selection: selection) { selection = $0 } }
    }

    private var chips: some View {
        ChipFlow {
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
                .foregroundStyle(range.contains(next) ? Palette.ink : Palette.muted)
                .frame(width: Touch.small, height: 36)
                .background(Palette.tile, in: Capsule())
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .buttonRepeatBehavior(.enabled)
        .disabled(!range.contains(next))
    }

    private func change(to next: Int) { value = min(range.upperBound, max(range.lowerBound, next)) }
}
