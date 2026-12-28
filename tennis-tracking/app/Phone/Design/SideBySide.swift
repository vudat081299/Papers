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

/// Side by side from the leading edge; one below the other for very large text.
@MainActor
struct LargeTextStack<Content: View>: View {
    var alignment: VerticalAlignment = .center
    let spacing: CGFloat
    /// Between the ones that stand below each other, when it differs.
    var stacked: CGFloat?
    @ViewBuilder let content: Content
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: stacked ?? spacing))
            : AnyLayout(HStackLayout(alignment: alignment, spacing: spacing))
        layout { content }
    }
}

/// A row that opens another page.
@MainActor
struct OpenRow<Content: View>: View {
    var padding: CGFloat = Space.s
    @ViewBuilder let content: Content

    var body: some View {
        HStack(spacing: Space.m) {
            content
            Image(systemName: "chevron.right").font(.footnote.weight(.bold)).foregroundStyle(Palette.faint).accessibilityHidden(true)
        }
        .padding(.vertical, padding)
        .frame(minHeight: Touch.button)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}
