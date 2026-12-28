import SwiftUI
import TennisCore

/// Two columns of counts, one column for large text. Each cell opens the strokes it counts.
@MainActor
struct CountGrid<Cell: View>: View {
    @ViewBuilder let cells: Cell
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let columns = Array(repeating: GridItem(.flexible(), spacing: Space.xl), count: typeSize.isAccessibilitySize ? 1 : 2)
        LazyVGrid(columns: columns, spacing: 0) { cells }
    }
}

@MainActor
struct CountCell<Mark: View>: View {
    let title: String
    let count: Int
    @ViewBuilder let mark: Mark
    @ScaledMetric(relativeTo: .body) private var markWidth: CGFloat = 18

    var body: some View {
        HStack(spacing: Space.s) {
            mark.frame(width: markWidth)
            Text(title).font(.subheadline).lineLimit(1).minimumScaleFactor(0.8)
            Spacer(minLength: Space.xs)
            Text("\(count)").font(.headline.monospacedDigit())
        }
        .foregroundStyle(count == 0 ? Palette.faint : Palette.ink)
        .frame(minHeight: Touch.small)
        .contentShape(Rectangle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(title): \(count) cú")
    }
}

/// What the marks and colours of the kinds mean, right where they are seen, with how many there are of each.
@MainActor
struct KindKey: View {
    let counts: [StrokeKind: Int]

    var body: some View {
        ChipFlow(spacing: Space.m) {
            ForEach((StrokeKind.playable + [.unknown]).filter { (counts[$0] ?? 0) > 0 }, id: \.self) { kind in
                HStack(spacing: 5) {
                    KindMark(kind, side: 9)
                    Text("\(kind.shortTitle) \(counts[kind] ?? 0)").font(.caption.monospacedDigit()).foregroundStyle(Palette.faint)
                }
                .accessibilityElement(children: .combine)
            }
        }
    }
}

/// One line of a legend.
@MainActor
struct KeyItem<Mark: View>: View {
    let text: String
    let mark: Mark

    init(_ text: String, @ViewBuilder mark: () -> Mark) {
        self.text = text
        self.mark = mark()
    }

    var body: some View {
        HStack(spacing: Space.s) {
            mark.frame(width: 18).accessibilityHidden(true)
            Text(text).foregroundStyle(Palette.faint)
        }
    }
}

/// The mark of a dashed line in a legend.
struct DashedLine: View {
    var body: some View {
        GeometryReader { proxy in
            Path { path in
                path.move(to: CGPoint(x: 0, y: 0.75))
                path.addLine(to: CGPoint(x: proxy.size.width, y: 0.75))
            }
            .stroke(Palette.net, style: StrokeStyle(lineWidth: 1.5, dash: [4, 3]))
        }
        .frame(height: 1.5)
    }
}

/// A number worth reading from across the room, with its unit.
@MainActor
struct BigNumber: View {
    let value: String
    var unit: String?
    @ScaledMetric(relativeTo: .largeTitle) private var size: CGFloat = 56

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 6) {
            Text(value)
                .font(.system(size: size, weight: .bold).monospacedDigit())
                .contentTransition(.numericText())
                .minimumScaleFactor(0.6).lineLimit(1)
            if let unit { Text(unit).font(.headline) }
        }
        .foregroundStyle(Palette.ink)
        .accessibilityElement(children: .combine)
    }
}

/// A choice in a row of filters.
@MainActor
struct Chip<Label: View>: View {
    let isOn: Bool
    /// The background when not chosen; on a card it has to differ from the card.
    var rest: Color = Palette.surface
    let action: () -> Void
    @ViewBuilder let label: Label

    var body: some View {
        Button(action: action) {
            HStack(spacing: 6) { label }
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(isOn ? Palette.onAccent : Palette.ink)
                .padding(.horizontal, 14)
                // Only felt once large text is higher than the chip.
                .padding(.vertical, 6)
                .frame(minHeight: 36)
                .background(isOn ? Palette.accent : rest, in: Capsule())
                .overlay { Capsule().strokeBorder(isOn ? .clear : Palette.outline, lineWidth: 1) }
                .frame(minHeight: Touch.small)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }
}

/// One or two words about the thing beside it.
@MainActor
struct Tag: View {
    let text: String

    init(_ text: String) { self.text = text }

    var body: some View {
        Text(text).font(.caption.weight(.semibold)).foregroundStyle(Palette.accent)
            .padding(.horizontal, 10).padding(.vertical, Space.xs)
            .background(Palette.jadePale, in: Capsule())
            .fixedSize()
    }
}

/// Long explanations stay one tap away: the button opens them on a half sheet.
@MainActor
struct MoreText: View {
    let paragraphs: [String]
    let title: String
    @State private var isOpen = false

    init(_ paragraphs: [String], title: String = "Cách tính") {
        self.title = title
        self.paragraphs = paragraphs.filter { !$0.isEmpty }
    }

    var body: some View {
        Button { isOpen = true } label: {
            HStack(spacing: 2) {
                Text(title)
                Image(systemName: "chevron.right").font(.caption.weight(.bold)).accessibilityHidden(true)
            }
        }
        .buttonStyle(.text)
        .tightTouch()
        .sheet(isPresented: $isOpen) {
            NavigationStack {
                ScrollView {
                    VStack(alignment: .leading, spacing: Space.l) {
                        ForEach(paragraphs, id: \.self) { Text($0).font(.body) }
                    }
                    .foregroundStyle(Palette.ink)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(Space.l)
                }
                .screenBackground()
                .navigationTitle(title)
                .navigationBarTitleDisplayMode(.inline)
                .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Đóng") { isOpen = false } } }
            }
            .presentationDetents([.medium, .large])
        }
    }
}

/// A screen with nothing to show yet, or nothing to show because something failed.
@MainActor
struct EmptyState<Actions: View>: View {
    let title: String
    let text: String
    @ViewBuilder let actions: Actions
    @Environment(\.verticalSizeClass) private var height

    init(_ title: String, text: String, @ViewBuilder actions: () -> Actions) {
        self.title = title
        self.text = text
        self.actions = actions()
    }

    var body: some View {
        // A phone on its side has no height for the picture above the words.
        let layout = height == .compact ? AnyLayout(HStackLayout(spacing: Space.xl)) : AnyLayout(VStackLayout(spacing: Space.l))
        layout {
            CourtScene().frame(maxWidth: 240).frame(height: 160)
            VStack(spacing: Space.l) {
                VStack(spacing: Space.s) {
                    Text(title).font(.title2.bold())
                    Text(text).font(.subheadline).foregroundStyle(Palette.faint)
                }
                .multilineTextAlignment(.center)
                actions
            }
        }
        .foregroundStyle(Palette.ink)
        .padding(height == .compact ? Space.l : Space.xl)
        .frame(maxWidth: height == .compact ? 640 : 420)
        .frame(maxWidth: .infinity)
    }
}

extension EmptyState where Actions == EmptyView {
    init(_ title: String, text: String) { self.init(title, text: text) { EmptyView() } }
}

private struct TightTouch: ViewModifier {
    @Environment(\.dynamicTypeSize) private var typeSize

    func body(content: Content) -> some View {
        // Very large text fills the 44 points by itself.
        content.padding(.vertical, typeSize.isAccessibilitySize ? 0 : -Space.m)
    }
}

extension View {
    /// Buttons that stay at the bottom of a screen while the rest scrolls.
    func bottomBar() -> some View {
        padding(.horizontal, Space.l)
            .padding(.vertical, Space.s)
            .background(Palette.background.ignoresSafeArea(edges: .bottom))
            .overlay(alignment: .top) { Hairline() }
    }

    /// For a line of text that can be tapped: it keeps its 44 points to tap and takes only the room of the text.
    func tightTouch() -> some View { modifier(TightTouch()) }

    /// Shows a one-button alert while `message` holds text.
    func errorAlert(_ title: String, message: Binding<String?>) -> some View {
        alert(title, isPresented: Binding(get: { message.wrappedValue != nil }, set: { if !$0 { message.wrappedValue = nil } })) {
            Button("Đóng", role: .cancel) {}
        } message: {
            Text(message.wrappedValue ?? "")
        }
    }
}
