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

/// One thing to do: a small picture, what, and a few words about it.
@MainActor
struct StepRow<Picture: View>: View {
    let title: String
    let detail: String
    let picture: Picture

    init(_ title: String, _ detail: String, @ViewBuilder picture: () -> Picture) {
        (self.title, self.detail) = (title, detail)
        self.picture = picture()
    }

    var body: some View {
        HStack(spacing: 14) {
            picture.frame(width: 78, height: 58).roundedPicture(small: true).accessibilityHidden(true)
            TwoLines(title, detail).fixedSize(horizontal: false, vertical: true)
        }
        .accessibilityElement(children: .combine)
    }
}

/// A choice in a row of filters.
@MainActor
struct Chip<Label: View>: View {
    let isOn: Bool
    /// The background when not chosen; on a card it has to differ from the card.
    var rest: Color = Palette.tile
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
                .frame(minHeight: Touch.small)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOn ? .isSelected : [])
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
                RowArrow(ink: Palette.accent)
            }
        }
        .buttonStyle(.text)
        .tightTouch()
        .sheet(isPresented: $isOpen) { TextSheet(title: title, paragraphs: paragraphs) }
    }
}

/// An explanation on a half sheet.
@MainActor
struct TextSheet: View {
    let title: String
    let paragraphs: [String]

    var body: some View { SheetPage(title, exit: .close) { ForEach(paragraphs, id: \.self) { Text($0).font(.body) } } }
}

/// A row of a list whose clip runs above it when it is on.
@MainActor
struct PickRow<Row: View>: View {
    let isOn: Bool
    let action: () -> Void
    @ViewBuilder let row: Row

    var body: some View {
        Button(action: action) {
            row.padding(.horizontal, Space.m)
                .padding(.vertical, Space.s)
                .background(isOn ? Palette.jadePale : .clear, in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOn ? .isSelected : [])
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
            .background(Palette.background.ignoresSafeArea(edges: [.bottom, .horizontal]))
            .overlay(alignment: .top) { Hairline() }
    }

    /// The one main button of a page, floating over its end. `isShown`: without a button nothing fades out either.
    func mainAction<Action: View>(isShown: Bool = true, @ViewBuilder _ action: () -> Action) -> some View {
        let action = action()
        return staysBelow {
            if isShown { action.buttonStyle(.primary).padding(.horizontal, Space.page).padding(.top, Space.xl).padding(.bottom, Space.s).fadesOutBelow() }
        }
    }

    /// What may be missing at the lower edge. In a stack, because nothing at all takes the height of the whole screen on iOS 26.
    func staysBelow<Below: View>(@ViewBuilder _ below: () -> Below) -> some View {
        let below = below()
        return safeAreaInset(edge: .bottom, spacing: 0) { VStack(spacing: 0) { below } }
    }

    /// Buttons that float over the end of a page, which fades out under them.
    func fadesOutBelow() -> some View {
        background {
            LinearGradient(colors: [Palette.background.opacity(0), Palette.background, Palette.background], startPoint: .top, endPoint: .bottom)
                .ignoresSafeArea(edges: [.bottom, .horizontal])
                .allowsHitTesting(false)
        }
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
