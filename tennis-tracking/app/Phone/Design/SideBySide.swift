import SwiftUI

/// Two things on one line while both fit unbroken, one under the other when they do not.
@MainActor
struct SideBySide<Leading: View, Trailing: View>: View {
    var alignment: VerticalAlignment = .firstTextBaseline
    @ViewBuilder let leading: Leading
    @ViewBuilder let trailing: Trailing

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: alignment) {
                leading
                Spacer(minLength: Space.s)
                trailing
            }
            VStack(alignment: .leading, spacing: Space.xs) {
                leading
                trailing
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

/// A name and its value.
@MainActor
struct ValueRow: View {
    let title: String
    let value: String

    init(_ title: String, _ value: String) {
        self.title = title
        self.value = value
    }

    var body: some View {
        SideBySide { Text(title).foregroundStyle(Palette.ink) } trailing: { Text(value).monospacedDigit().foregroundStyle(Palette.faint) }
            .accessibilityElement(children: .combine)
    }
}
