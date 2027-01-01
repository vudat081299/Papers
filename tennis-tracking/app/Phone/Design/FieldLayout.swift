import SwiftUI

/// A picture that is worked on with its tools on one side, the panel on the other; one above the other when the phone stands upright.
@MainActor
struct FieldLayout<Main: View, Panel: View>: View {
    @ViewBuilder let main: Main
    @ViewBuilder let panel: Panel
    @Environment(\.verticalSizeClass) private var height

    var body: some View {
        GeometryReader { proxy in
            let isWide = height == .compact
            // One layout that changes its axis keeps the state of both while the phone turns.
            let layout = isWide ? AnyLayout(HStackLayout(spacing: Space.l)) : AnyLayout(VStackLayout(spacing: Space.m))
            layout {
                VStack(spacing: Space.s) { main }
                    .frame(maxWidth: .infinity, maxHeight: isWide ? .infinity : nil, alignment: .top)
                    .layoutPriority(1)
                    // A phone on its side is too low for the largest text next to a picture. The panel scrolls and keeps it.
                    .dynamicTypeSize(...(isWide ? DynamicTypeSize.xxxLarge : .accessibility5))
                VStack(spacing: Space.s) { panel }
                    .frame(width: isWide ? min(320, proxy.size.width * 0.4) : nil)
                    .frame(maxWidth: isWide ? nil : .infinity, maxHeight: .infinity)
                    .dynamicTypeSize(...(isWide ? DynamicTypeSize.accessibility1 : .accessibility5))
            }
            .padding(isWide ? Space.m : Space.l)
        }
    }
}

extension View {
    /// Outdoors: dark in both appearances of the phone.
    func fieldScreen(_ background: Color = Palette.scrim) -> some View {
        foregroundStyle(Palette.ink)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(background.ignoresSafeArea())
            .environment(\.colorScheme, .dark)
    }

    /// A coloured rim around the whole display.
    func edgeFrame(_ color: Color?) -> some View {
        overlay {
            if let color {
                EdgeFrame().fill(color, style: FillStyle(eoFill: true)).ignoresSafeArea().allowsHitTesting(false).accessibilityHidden(true)
            }
        }
        .environment(\.colorScheme, .dark)
    }
}

/// Round inside and square outside, so that the corners of the display are filled too.
private struct EdgeFrame: Shape {
    private let width: CGFloat = 9

    func path(in rect: CGRect) -> Path {
        var path = Path(rect)
        path.addPath(Path(roundedRect: rect.insetBy(dx: width, dy: width), cornerRadius: 44, style: .continuous))
        return path
    }
}

/// What does not fit into a panel, with a fade and an arrow as long as there is more below.
@MainActor
struct PanelScroll<Content: View>: View {
    @ViewBuilder let content: Content
    /// How far the content reaches below the edge.
    @State private var rest: CGFloat = 0
    private static var space: String { "panel" }

    var body: some View {
        GeometryReader { panel in
            ScrollView {
                VStack(alignment: .leading, spacing: Space.s) { content }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background {
                        GeometryReader { inside in
                            let below: CGFloat = inside.frame(in: .named(Self.space)).maxY - panel.size.height
                            Color.clear.onChange(of: below, initial: true) { _, below in rest = below }
                        }
                    }
            }
            .coordinateSpace(.named(Self.space))
            .scrollBounceBehavior(.basedOnSize)
            .mask {
                VStack(spacing: 0) {
                    Color.black
                    LinearGradient(colors: [.black, hasMore ? .clear : .black], startPoint: .top, endPoint: .bottom).frame(height: 32)
                }
            }
            .overlay(alignment: .bottom) {
                if hasMore {
                    Image(systemName: "chevron.compact.down").font(.system(size: 20, weight: .bold)).allowsHitTesting(false).accessibilityHidden(true)
                }
            }
        }
    }

    private var hasMore: Bool { rest > Space.s }
}

/// Words that may scroll and the buttons that never do: below them, or beside them on a phone on its side, which is too low for both.
@MainActor
struct WordsAndButtons<Words: View, Buttons: View>: View {
    @ViewBuilder let words: Words
    @ViewBuilder let buttons: Buttons
    @Environment(\.verticalSizeClass) private var height

    var body: some View {
        let isWide = height == .compact
        let layout = isWide ? AnyLayout(HStackLayout(spacing: Space.xl)) : AnyLayout(VStackLayout(spacing: Space.l))
        layout {
            PanelScroll { words }
            VStack(spacing: Space.m) { buttons }.frame(maxWidth: isWide ? 260 : .infinity)
        }
        .dynamicTypeSize(...(isWide ? DynamicTypeSize.accessibility1 : .accessibility5))
    }
}

extension View {
    /// `WordsAndButtons` as a whole dark screen.
    func nightPage() -> some View { padding(Space.page).nightScreen() }
}
