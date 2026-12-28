import SwiftUI

@MainActor
struct Card<Content: View, Trailing: View>: View {
    let title: String?
    let trailing: Trailing
    let content: Content

    init(_ title: String? = nil, @ViewBuilder content: () -> Content, @ViewBuilder trailing: () -> Trailing) {
        self.title = title
        self.trailing = trailing()
        self.content = content()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Space.m) {
            if let title {
                SideBySide { Text(title).font(.headline).accessibilityAddTraits(.isHeader) } trailing: { trailing }
            }
            content
        }
        .foregroundStyle(Palette.ink)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(Space.l)
        .background(Palette.surface, in: RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
    }
}

extension Card where Trailing == EmptyView {
    init(_ title: String? = nil, @ViewBuilder content: () -> Content) {
        self.init(title, content: content, trailing: { EmptyView() })
    }
}

extension View {
    /// The background of every indoor screen.
    func screenBackground() -> some View {
        background(Palette.background.ignoresSafeArea())
    }
}

extension View {
    /// A row of a form: our surface, and no more height than its 44-point content needs.
    func formRow() -> some View {
        listRowBackground(Palette.surface)
            .listRowInsets(EdgeInsets(top: Space.xs, leading: Space.l, bottom: Space.xs, trailing: Space.l))
    }
}
