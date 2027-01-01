import SwiftUI

/// The three main pages and the pages behind them: one scroll, dark green at the top with the answer or the picture, the page below it. Once the
/// top has scrolled away, `compact` stands in for it in a strip that keeps the round corners of the page.
@MainActor
struct HeroPage<Hero: View, Compact: View, Content: View>: View {
    private let hero: Hero
    private let compact: Compact
    private let content: Content
    @State private var pageTop = CGFloat.infinity
    @State private var stripBottom = CGFloat.zero
    @Environment(\.isBelowBand) private var isBelowBand
    @Environment(\.pagerInsets) private var pagerInsets

    init(@ViewBuilder hero: () -> Hero, @ViewBuilder compact: () -> Compact, @ViewBuilder content: () -> Content) {
        self.hero = hero()
        self.compact = compact()
        self.content = content()
    }

    private static var below: CGFloat { 1000 }

    private var isScrolled: Bool { pageTop <= stripBottom }

    var body: some View {
        // The grounds reach the edges of the phone, the words stay clear of its notch. On its side both are far apart.
        GeometryReader { proxy in
            let insets = proxy.safeAreaInsets.widened(to: pagerInsets)
            // On its side a phone shows no clock, and nothing else keeps the first line away from the edge.
            let top = max(0, Space.l - insets.top)
            scroll(insets, top: top)
                .overlay(alignment: .top) { strip(insets, top: top) }
                .ignoresSafeArea(.container, edges: .horizontal)
        }
        .background(ground)
        .onPreferenceChange(PageTop.self) { top in Task { @MainActor in pageTop = top } }
        .onPreferenceChange(StripBottom.self) { bottom in Task { @MainActor in stripBottom = bottom } }
    }

    private func scroll(_ insets: EdgeInsets, top: CGFloat) -> some View {
        ScrollView {
            VStack(spacing: 0) {
                hero
                    .besideNotch(insets)
                    .padding(.top, top)
                    .foregroundStyle(Palette.onNight)
                    .frame(maxWidth: .infinity)
                    .padding(.bottom, Radius.page + Space.l)
                    .background(alignment: .top) { if isBelowBand { BandFade() } }
                    .background { NightGround().padding(.top, -NightGround.above) }
                page(insets)
            }
        }
    }

    private func page(_ insets: EdgeInsets) -> some View {
        VStack(alignment: .leading, spacing: 0) { content }
            .foregroundStyle(Palette.ink)
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(.horizontal, Space.page)
            .besideNotch(insets)
            .padding(.top, 22)
            .padding(.bottom, Space.xl)
            .background {
                // Further down than the words, so that a short page does not end above the dark ground.
                UnevenRoundedRectangle(topLeadingRadius: Radius.page, topTrailingRadius: Radius.page, style: .continuous)
                    .fill(Palette.background).padding(.bottom, -Self.below)
            }
            .background { GeometryReader { proxy in Color.clear.preference(key: PageTop.self, value: proxy.frame(in: .global).minY) } }
            .padding(.top, -Radius.page)
    }

    /// Seen only when the page is pulled past one of its ends.
    private var ground: some View {
        VStack(spacing: 0) {
            Palette.nightEdge
            Palette.background
        }
        .ignoresSafeArea()
    }

    private func strip(_ insets: EdgeInsets, top: CGFloat) -> some View {
        VStack(spacing: 0) {
            compact
                .besideNotch(insets)
                .padding(.top, top)
                .foregroundStyle(Palette.onNight)
                .frame(maxWidth: .infinity)
                .background { GeometryReader { proxy in Color.clear.preference(key: StripBottom.self, value: proxy.frame(in: .global).maxY) } }
                .background { Palette.nightEdge.ignoresSafeArea(edges: .top) }
            InnerCorners().fill(Palette.nightEdge, style: FillStyle(eoFill: true)).frame(height: Radius.page).clipped()
        }
        .opacity(isScrolled ? 1 : 0)
        .animation(.easeOut(duration: 0.15), value: isScrolled)
        .allowsHitTesting(isScrolled)
        // Hiding alone leaves the menu in the strip readable.
        .accessibilityElement(children: isScrolled ? .contain : .ignore)
        .accessibilityHidden(!isScrolled)
    }
}

private extension View {
    func besideNotch(_ insets: EdgeInsets) -> some View { padding(.leading, insets.leading).padding(.trailing, insets.trailing) }
}

extension HeroPage where Compact == NoStrip {
    /// For a page behind another: its navigation bar already says where the player is.
    init(@ViewBuilder hero: () -> Hero, @ViewBuilder content: () -> Content) { self.init(hero: hero, compact: { NoStrip() }, content: content) }
}

struct NoStrip: View {
    var body: some View { Color.clear.frame(height: 0) }
}

private struct PageTop: PreferenceKey {
    static let defaultValue = CGFloat.infinity
    static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) { value = min(value, nextValue()) }
}

private struct StripBottom: PreferenceKey {
    static let defaultValue = CGFloat.zero
    static func reduce(value: inout CGFloat, nextValue: () -> CGFloat) { value = max(value, nextValue()) }
}

/// A band and the round top of the page over it. Filled by the even-odd rule, only the two corners are left.
private struct InnerCorners: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path(rect)
        path.addPath(Path(roundedRect: CGRect(x: rect.minX, y: rect.minY, width: rect.width, height: rect.height * 3), cornerRadius: Radius.page, style: .continuous))
        return path
    }
}

/// Out of the colour of the band above, instead of a line where the page begins.
private struct BandFade: View {
    var body: some View { LinearGradient(colors: [Palette.nightEdge, .clear], startPoint: .top, endPoint: .bottom).frame(height: 96) }
}

private struct PagerInsetsKey: EnvironmentKey {
    static let defaultValue = EdgeInsets()
}

private extension EdgeInsets {
    func widened(to other: EdgeInsets) -> EdgeInsets {
        EdgeInsets(top: top, leading: max(leading, other.leading), bottom: bottom, trailing: max(trailing, other.trailing))
    }
}

private struct BelowBandKey: EnvironmentKey {
    static let defaultValue = false
}

extension EnvironmentValues {
    /// Pages side by side reach the edges of the phone and no longer know where its notch is: what holds them says it.
    var pagerInsets: EdgeInsets {
        get { self[PagerInsetsKey.self] }
        set { self[PagerInsetsKey.self] = newValue }
    }

    /// A band of the darkest green ends where the page begins: a navigation bar, or what is behind the clock of the phone.
    var isBelowBand: Bool {
        get { self[BelowBandKey.self] }
        set { self[BelowBandKey.self] = newValue }
    }
}

struct NightGround: View {
    /// How far it goes on behind the navigation bar and the clock of the phone.
    static let above: CGFloat = 140

    var body: some View {
        GeometryReader { proxy in
            RadialGradient(stops: [.init(color: Palette.nightGlow, location: 0), .init(color: Palette.night, location: 0.48), .init(color: Palette.nightEdge, location: 1)],
                           center: UnitPoint(x: 0.5, y: 0.56), startRadius: 0, endRadius: max(proxy.size.width, proxy.size.height * 0.56))
        }
    }
}

extension View {
    /// A whole screen on the dark ground, in both appearances of the phone.
    func nightScreen() -> some View {
        frame(maxWidth: .infinity, maxHeight: .infinity)
            .foregroundStyle(Palette.onNight)
            .background { NightGround().ignoresSafeArea() }
            .environment(\.colorScheme, .dark)
    }

    /// A panel a little lighter than the dark top it stands on.
    func nightTile() -> some View {
        padding(Space.l)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Palette.nightGlass, in: RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
    }
}

/// A page before its first data: only the dark ground, so that nothing flashes and the clock of the phone can be read.
@MainActor
struct LoadingTop: View {
    let text: String

    init(_ text: String) { self.text = text }

    var body: some View { ProgressView(text).tint(Palette.onNight).nightScreen() }
}

/// The question a page answers, small, and the answer, as large as anything on it.
@MainActor
struct HeroTitle: View {
    let question: String
    let answer: String

    init(_ question: String, _ answer: String) { (self.question, self.answer) = (question, answer) }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(question).font(.subheadline.weight(.medium)).foregroundStyle(Palette.onNightFaint)
            Text(answer).bigTitle()
        }
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }
}

/// The same two lines once the top has scrolled away.
@MainActor
struct HeroStrip: View {
    let question: String
    let answer: String

    init(_ question: String, _ answer: String) { (self.question, self.answer) = (question, answer) }

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(question).smallPrint(Palette.onNightFaint).lineLimit(1)
            Text(answer).font(.title2.bold())
        }
        .dynamicTypeSize(...DynamicTypeSize.accessibility1)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, Space.page)
        .padding(.bottom, Space.s)
        .accessibilityElement(children: .combine)
    }
}

/// What stands in the middle of a ring. It shrinks before it touches the ticks.
@MainActor
struct RingNumber: View {
    let value: String
    let caption: String
    @ScaledMetric(relativeTo: .largeTitle) private var size: CGFloat = 76

    init(_ value: String, _ caption: String) { (self.value, self.caption) = (value, caption) }

    var body: some View {
        VStack(spacing: Space.xs) {
            Text(value).font(.system(size: size, weight: .bold)).tracking(-3).contentTransition(.numericText())
                .lineLimit(1).minimumScaleFactor(0.4)
            Text(caption).font(.headline.weight(.medium)).foregroundStyle(Palette.onNightFaint).multilineTextAlignment(.center)
                .lineLimit(2).minimumScaleFactor(0.6)
        }
        .foregroundStyle(Palette.onNight)
        // The ring does not grow with the text.
        .dynamicTypeSize(...DynamicTypeSize.xLarge)
        .accessibilityElement(children: .combine)
    }
}

/// A small mark of a drawing and what it stands for.
@MainActor
struct LegendEntry<Mark: View>: View {
    let text: String
    let mark: Mark

    init(_ text: String, @ViewBuilder mark: () -> Mark) { (self.text, self.mark) = (text, mark()) }

    var body: some View {
        HStack(spacing: 6) {
            mark.accessibilityHidden(true)
            Text(text)
        }
        .accessibilityElement(children: .combine)
    }
}

/// Coloured dots and what they stand for, in a row under a drawing.
@MainActor
struct LegendRow: View {
    struct Entry: Identifiable {
        let color: Color
        let text: String
        var id: String { text }
        init(_ color: Color, _ text: String) { (self.color, self.text) = (color, text) }
    }
    let entries: [Entry]

    init(_ entries: [Entry]) { self.entries = entries }

    var body: some View {
        ChipFlow(spacing: Space.l) {
            ForEach(entries) { entry in
                LegendEntry(entry.text) { Circle().fill(entry.color).frame(width: 9, height: 9) }
            }
        }
        .font(.subheadline.weight(.medium))
    }
}

// MARK: Parts of the page below

/// A part of a main page: a heading, a remark, its content, and a thin line above it unless it is the first.
@MainActor
struct PagePart<Content: View, Trailing: View>: View {
    let title: String?
    let remark: String?
    let isFirst: Bool
    let content: Content
    let trailing: Trailing

    init(_ title: String? = nil, remark: String? = nil, isFirst: Bool = false, @ViewBuilder content: () -> Content, @ViewBuilder trailing: () -> Trailing) {
        self.title = title
        self.remark = remark
        self.isFirst = isFirst
        self.content = content()
        self.trailing = trailing()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Space.m) {
            if !isFirst { Hairline().padding(.vertical, Space.xs) }
            if title != nil || remark != nil {
                VStack(alignment: .leading, spacing: 2) {
                    if let title { SideBySide { Text(title).font(.headline).accessibilityAddTraits(.isHeader) } trailing: { trailing } }
                    if let remark { Text(remark).smallPrint() }
                }
            }
            content
        }
        .padding(.bottom, Space.m)
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

extension PagePart where Trailing == EmptyView {
    init(_ title: String? = nil, remark: String? = nil, isFirst: Bool = false, @ViewBuilder content: () -> Content) {
        self.init(title, remark: remark, isFirst: isFirst, content: content, trailing: { EmptyView() })
    }
}

/// Something left to do, how far it is, and the button that goes on with it.
@MainActor
struct TaskRow: View {
    let title: String
    /// `nil` when nothing is counted.
    var share: Double?
    let remark: String
    let button: String
    let action: () -> Void

    var body: some View {
        LargeTextStack(spacing: Space.l, stacked: Space.s) {
            VStack(alignment: .leading, spacing: 6) {
                Text(title).font(.headline)
                if let share { ShareBar(share: share, color: Palette.jade, height: 8) }
                Text(remark).smallPrint()
            }
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity, alignment: .leading)
            Button(button, action: action).buttonStyle(.compact).fixedSize()
        }
    }
}

// MARK: Navigation

private struct NightNavigation: ViewModifier {
    let title: String
    let band: Color

    func body(content: Content) -> some View {
        content
            .environment(\.isBelowBand, true)
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            // Without a background of its own the bar ignores its colour scheme, and the way back is dark on dark.
            .toolbarBackground(band, for: .navigationBar)
            .toolbarBackground(.visible, for: .navigationBar)
            .toolbarColorScheme(.dark, for: .navigationBar)
            .toolbar {
                ToolbarItem(placement: .principal) {
                    Text(title).font(.headline).foregroundStyle(Palette.onNight).lineLimit(1).accessibilityAddTraits(.isHeader)
                }
            }
            .tint(Palette.onNight)
    }
}

extension View {
    /// The navigation bar of a page with a dark top: white words on the colour the page begins with, `Palette.scrim` above a video.
    /// Set `.tint(Palette.accent)` again on the page itself.
    func nightNavigation(_ title: String, band: Color = Palette.nightEdge) -> some View { modifier(NightNavigation(title: title, band: band)) }

    /// The navigation bar of a page without one: a dark band, so that the clock of the phone can be read on every page.
    func bandNavigation(_ title: String) -> some View {
        navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbarBackground(Palette.night, for: .navigationBar)
            .toolbarBackground(.visible, for: .navigationBar)
            .toolbarColorScheme(.dark, for: .navigationBar)
    }
}
