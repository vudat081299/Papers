import SwiftUI

/// A panel a little lighter than the page, for sheets and settings. The main pages put their parts straight on the page, see `PagePart`. `content` is made of parts, each with its own
/// padding.
@MainActor
struct CardFrame<Content: View, Trailing: View>: View {
    let title: String?
    let content: Content
    let trailing: Trailing

    init(_ title: String? = nil, @ViewBuilder content: () -> Content, @ViewBuilder trailing: () -> Trailing) {
        self.title = title
        self.content = content()
        self.trailing = trailing()
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
        VStack(alignment: .leading, spacing: 0) {
            if let title {
                SideBySide { Text(title).font(.headline).accessibilityAddTraits(.isHeader) } trailing: { trailing }
                    .padding(.horizontal, Space.l)
                    .padding(.vertical, 14)
            }
            content
        }
        .foregroundStyle(Palette.ink)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(Palette.surface)
        // Hides the line on top of the first part when there is no title.
        .overlay(alignment: .top) { if title == nil { Palette.surface.frame(height: 1) } }
        .clipShape(shape)
    }
}

extension CardFrame where Trailing == EmptyView {
    init(_ title: String? = nil, @ViewBuilder content: () -> Content) { self.init(title, content: content, trailing: { EmptyView() }) }
}

/// A card with one part.
@MainActor
struct Card<Content: View, Trailing: View>: View {
    let title: String?
    let content: Content
    let trailing: Trailing

    init(_ title: String? = nil, @ViewBuilder content: () -> Content, @ViewBuilder trailing: () -> Trailing) {
        self.title = title
        self.content = content()
        self.trailing = trailing()
    }

    var body: some View {
        CardFrame(title) { CardPart { content } } trailing: { trailing }
    }
}

extension Card where Trailing == EmptyView {
    init(_ title: String? = nil, @ViewBuilder content: () -> Content) { self.init(title, content: content, trailing: { EmptyView() }) }
}

// MARK: Parts

@MainActor
struct CardPart<Content: View>: View {
    var spacing: CGFloat = Space.m
    @ViewBuilder let content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: spacing) { content }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(Space.l)
            .overlay(alignment: .top) { Hairline() }
    }
}

struct Hairline: View {
    var body: some View { Palette.line.frame(height: 1) }
}

// MARK: Screens and rows

extension View {
    /// The background of every indoor screen.
    func screenBackground() -> some View { background(Palette.background.ignoresSafeArea()) }

    /// What is typed into.
    func inputField() -> some View {
        padding(.horizontal, Space.m)
            .padding(.vertical, Space.s)
            .frame(minHeight: Touch.small)
            .background(Palette.sunken, in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
    }

    /// A row of a plain list that draws its own card, or none.
    func bareRow(top: CGFloat = Space.xs, bottom: CGFloat = Space.xs) -> some View {
        listRowSeparator(.hidden)
            .listRowBackground(Color.clear)
            .listRowInsets(EdgeInsets(top: top, leading: Space.l, bottom: bottom, trailing: Space.l))
    }

    /// A row of a plain list: a slice of the one card that all its neighbours share.
    func cardRow(isFirst: Bool, isLast: Bool) -> some View {
        listRowSeparator(.hidden)
            .listRowInsets(EdgeInsets(top: 0, leading: Space.l * 2, bottom: 0, trailing: Space.l * 2))
            .listRowBackground(CardRowBackground(isFirst: isFirst, isLast: isLast))
    }
}

/// Behind a row of a list, so that several rows together look like one card.
@MainActor
struct CardRowBackground: View {
    let isFirst: Bool
    let isLast: Bool

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
        // The edge of a taller card, of which this row shows a slice.
        Color.clear
            .overlay {
                shape.fill(Palette.surface)
                    .padding(.top, isFirst ? 0 : -Radius.card * 2)
                    .padding(.bottom, isLast ? 0 : -Radius.card * 2)
            }
            .clipped()
            .overlay(alignment: .top) { if !isFirst { Hairline().padding(.horizontal, 1) } }
            .padding(.horizontal, Space.l)
    }
}
