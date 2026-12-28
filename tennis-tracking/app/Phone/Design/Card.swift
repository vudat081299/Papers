import SwiftUI

/// White, with an edge and a title above a thin line, like the panels of the dashboard. `content` is made of parts, each with its own
/// padding: `CardPart` for words, `FigurePart` for a drawing, `StatPart` for numbers.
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
        .clipShape(shape)
        // Above the content: it hides the line on top of the first part when there is no title.
        .overlay { shape.strokeBorder(Palette.line, lineWidth: 1) }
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

/// A drawing from edge to edge, on the pale ground of every drawing.
@MainActor
struct FigurePart<Content: View>: View {
    @ViewBuilder let content: Content

    var body: some View {
        content
            .frame(maxWidth: .infinity)
            .background(FigureGround())
            .overlay(alignment: .top) { Hairline() }
    }
}

struct Hairline: View {
    var body: some View { Palette.hairline.frame(height: 1) }
}

/// Numbers next to each other between thin lines, one below the other for large text.
@MainActor
struct StatPart: View {
    let stats: [Stat]
    @Environment(\.dynamicTypeSize) private var typeSize

    init(_ stats: [Stat]) { self.stats = stats }

    var body: some View {
        Group {
            if typeSize.isAccessibilitySize {
                VStack(spacing: 0) {
                    ForEach(stats) { stat in cell(stat).overlay(alignment: .top) { Hairline() } }
                }
            } else {
                HStack(alignment: .top, spacing: 0) {
                    ForEach(stats) { stat in
                        cell(stat)
                            .frame(maxHeight: .infinity, alignment: .top)
                            .overlay(alignment: .leading) { if stat != stats.first { Palette.hairline.frame(width: 1) } }
                    }
                }
                .fixedSize(horizontal: false, vertical: true)
                .overlay(alignment: .top) { Hairline() }
            }
        }
    }

    private func cell(_ stat: Stat) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(stat.name).font(.footnote).foregroundStyle(Palette.faint).lineLimit(typeSize.isAccessibilitySize ? nil : 1).minimumScaleFactor(0.8)
            (Text(stat.value).font(.title.bold().monospacedDigit()) + Text(stat.unit.isEmpty ? "" : "\u{00A0}" + stat.unit).font(.subheadline.weight(.semibold)))
                .contentTransition(.numericText())
                .lineLimit(1).minimumScaleFactor(0.6)
            if !stat.note.isEmpty { Text(stat.note).font(.caption).foregroundStyle(Palette.faint) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.leading, Space.l)
        .padding(.trailing, Space.s)
        .padding(.vertical, Space.m)
        .accessibilityElement(children: .combine)
    }
}

// MARK: Screens and rows

extension View {
    /// The background of every indoor screen.
    func screenBackground() -> some View { background(Palette.background.ignoresSafeArea()) }

    /// Our surface with its edge, for what is no card with a title.
    func cardSurface(radius: CGFloat = Radius.button, edge: Color = Palette.line, width: CGFloat = 1) -> some View {
        let shape = RoundedRectangle(cornerRadius: radius, style: .continuous)
        return background(Palette.surface, in: shape).overlay { shape.strokeBorder(edge, lineWidth: width) }
    }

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
    var fill = Palette.surface

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
        // The edge of a taller card, of which this row shows a slice.
        Color.clear
            .overlay {
                shape.fill(fill)
                    .overlay { shape.strokeBorder(Palette.line, lineWidth: 1) }
                    .padding(.top, isFirst ? 0 : -Radius.card * 2)
                    .padding(.bottom, isLast ? 0 : -Radius.card * 2)
            }
            .clipped()
            .overlay(alignment: .top) { if !isFirst { Hairline().padding(.horizontal, 1) } }
            .padding(.horizontal, Space.l)
    }
}
