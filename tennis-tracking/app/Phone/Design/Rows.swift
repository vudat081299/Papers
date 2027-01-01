import SwiftUI

// Rows of a `CardFrame`, like the settings of the phone: the signs in one column, the names in one column, a thin line that begins at the names.

/// The white sign on its coloured tile at the head of a row.
@MainActor
struct SignTile: View {
    static let side: CGFloat = 30
    let symbol: String
    let color: Color
    /// Of `side` for the text size of the phone.
    let width: CGFloat

    var body: some View {
        Image(systemName: symbol)
            .font(.system(size: width * 0.5, weight: .semibold))
            .foregroundStyle(.white)
            .frame(width: width, height: width)
            .background(color, in: RoundedRectangle(cornerRadius: width * 0.27, style: .continuous))
            .accessibilityHidden(true)
    }
}

extension View {
    /// A row of a `CardFrame`. `lead`: from its words' place to what stands before them, which the thin line leaves out.
    func groupRow(after lead: CGFloat = 0, vertical: CGFloat = Space.s) -> some View {
        frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, Space.l)
            .padding(.vertical, vertical)
            .frame(minHeight: Touch.button)
            .contentShape(Rectangle())
            .overlay(alignment: .top) { Hairline().padding(.leading, Space.l + lead) }
    }
}

/// Any row with a sign: `content` is what stands beside it.
@MainActor
struct SignRow<Content: View>: View {
    let symbol: String
    var tint: Color = Palette.signNight
    @ViewBuilder let content: Content
    @ScaledMetric(relativeTo: .body) private var side = SignTile.side

    var body: some View {
        // Large letters leave no room for a sign that grows as fast.
        let width = min(side, Touch.small)
        HStack(spacing: Space.m) {
            SignTile(symbol: symbol, color: tint, width: width)
            content.frame(maxWidth: .infinity, alignment: .leading)
        }
        .foregroundStyle(Palette.ink)
        .groupRow(after: width + Space.m)
    }
}

/// A sign, what it is, its value in grey, and what a tap does.
@MainActor
struct RowLabel: View {
    enum End { case arrow, menu, none }

    let title: String
    let detail: String?
    let symbol: String
    let tint: Color
    let value: String?
    let end: End

    init(_ title: String, _ detail: String? = nil, symbol: String, tint: Color = Palette.signNight, value: String? = nil, end: End = .arrow) {
        (self.title, self.detail, self.symbol, self.tint, self.value, self.end) = (title, detail, symbol, tint, value, end)
    }

    var body: some View {
        SignRow(symbol: symbol, tint: tint) {
            HStack(spacing: Space.s) {
                if let value {
                    SideBySide(alignment: .center) { words } trailing: { Text(value).monospacedDigit().foregroundStyle(Palette.faint) }
                } else {
                    words.frame(maxWidth: .infinity, alignment: .leading)
                }
                switch end {
                case .arrow: RowArrow()
                case .menu: MenuArrow().foregroundStyle(Palette.faint)
                case .none: EmptyView()
                }
            }
        }
        .accessibilityElement(children: .combine)
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(title)
            if let detail, !detail.isEmpty { Text(detail).smallPrint() }
        }
        .multilineTextAlignment(.leading)
    }
}

/// A setting whose answers open as a menu.
@MainActor
struct ChoiceRow<Value: Hashable>: View {
    let title: String
    let symbol: String
    let tint: Color
    let options: [(Value, String)]
    @Binding var selection: Value

    init(_ title: String, symbol: String, tint: Color = Palette.signNight, _ options: [(Value, String)], _ selection: Binding<Value>) {
        (self.title, self.symbol, self.tint, self.options) = (title, symbol, tint, options)
        _selection = selection
    }

    var body: some View {
        Menu {
            Picker(title, selection: $selection) { ForEach(options, id: \.0) { Text($0.1).tag($0.0) } }
        } label: {
            RowLabel(title, symbol: symbol, tint: tint, value: options.first { $0.0 == selection }?.1, end: .menu)
        }
        .buttonStyle(.row)
    }
}

/// A row that opens an explanation.
@MainActor
struct TextRow: View {
    let title: String
    let symbol: String
    let tint: Color
    let paragraphs: [String]
    @State private var isOpen = false

    init(_ title: String, symbol: String, tint: Color = Palette.signNight, _ paragraphs: [String]) {
        (self.title, self.symbol, self.tint, self.paragraphs) = (title, symbol, tint, paragraphs)
    }

    var body: some View {
        Button { isOpen = true } label: { RowLabel(title, symbol: symbol, tint: tint) }
            .buttonStyle(.row)
            .sheet(isPresented: $isOpen) { TextSheet(title: title, paragraphs: paragraphs) }
    }
}

/// The whole row turns darker under the finger.
struct RowButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View { configuration.label.background(configuration.isPressed ? Palette.sunken : .clear) }
}

extension ButtonStyle where Self == RowButtonStyle {
    static var row: RowButtonStyle { RowButtonStyle() }
}
