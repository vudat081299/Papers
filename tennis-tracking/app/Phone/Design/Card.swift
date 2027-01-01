import SwiftUI

/// A panel a little lighter than the page with its rows or parts, each with its own padding: `RowLabel`, `groupRow`, `CardPart`. Its small title stands above it, further left than the
/// rows, and what there is to know about them below it. On a main page `PagePart` has the title.
@MainActor
struct CardFrame<Content: View, Trailing: View>: View {
    let title: String?
    let footer: String?
    let content: Content
    let trailing: Trailing

    init(_ title: String? = nil, footer: String? = nil, @ViewBuilder content: () -> Content, @ViewBuilder trailing: () -> Trailing) {
        self.title = title
        self.footer = footer
        self.content = content()
        self.trailing = trailing()
    }

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
        VStack(alignment: .leading, spacing: Space.s) {
            if let title {
                SideBySide {
                    Text(title).font(.subheadline.weight(.semibold)).foregroundStyle(Palette.faint).accessibilityAddTraits(.isHeader)
                } trailing: { trailing }
                    .padding(.horizontal, Space.xs)
                    .padding(.top, Space.s)
            }
            VStack(alignment: .leading, spacing: 0) { content }
                .foregroundStyle(Palette.ink)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Palette.surface)
                // Hides the line on top of the first part.
                .overlay(alignment: .top) { Palette.surface.frame(height: 1).allowsHitTesting(false) }
                .clipShape(shape)
            if let footer { Text(footer).smallPrint().padding(.horizontal, Space.l).fixedSize(horizontal: false, vertical: true) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

extension CardFrame where Trailing == EmptyView {
    init(_ title: String? = nil, footer: String? = nil, @ViewBuilder content: () -> Content) {
        self.init(title, footer: footer, content: content, trailing: { EmptyView() })
    }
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
            .overlay(alignment: .top) { Hairline().padding(.leading, Space.l) }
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
            .overlay(alignment: .top) { if !isFirst { Hairline().padding(.leading, StrokeRow.lead) } }
            .padding(.horizontal, Space.l)
    }
}
