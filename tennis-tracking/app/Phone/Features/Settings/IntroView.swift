import SwiftUI
import TennisCore

/// First run: what the app does, which hand holds the racket, how to set up, whose consent every session needs.
@MainActor
struct IntroView: View {
    enum Page: Int, CaseIterable { case idea, hands, setup, consent }

    @Bindable var settings: AppSettings
    @State private var page: Page

    init(settings: AppSettings, page: Page = .idea) {
        self.settings = settings
        _page = State(initialValue: page)
    }

    var body: some View {
        VStack(spacing: 0) {
            TabView(selection: $page) {
                idea.tag(Page.idea)
                hands.tag(Page.hands)
                setup.tag(Page.setup)
                consent.tag(Page.consent)
            }
            .tabViewStyle(.page(indexDisplayMode: .never))
            next.padding(Space.l)
        }
        .screenBackground()
        .interactiveDismissDisabled()
    }

    // MARK: Pages

    private var idea: some View {
        IntroPage("Xem lại từng cú đánh") { CourtScene() } content: {
            IntroLine("iphone.gen3", "Đặt iPhone sau góc sân, đeo Watch")
            IntroLine("figure.tennis", "Bấm Start rồi chơi, app tìm từng cú đánh")
            IntroLine("flag.fill", "Vừa hỏng một cú? Bấm Mark trên Watch")
        }
    }

    private var hands: some View {
        IntroPage("Bạn cầm vợt tay nào?") { SymbolScene(symbol: "applewatch") } content: {
            Card { HandPickers(racket: $settings.racketHand, watch: $settings.watchWrist) }
            IntroLine("applewatch", "Đeo Watch ở tay cầm vợt là tốt nhất")
            IntroLine("person", "Một buổi chỉ một người đeo")
        }
    }

    private var setup: some View {
        IntroPage("Đặt máy và vỗ tay") { CameraPlaceScene(hand: settings.racketHand) } content: {
            IntroLine("ruler", "Sau \(CourtGuide.Corner.forehand(of: settings.racketHand).title.lowercased()), phía thuận tay, cao quá đầu")
            IntroLine("viewfinder", "Chạm các giao điểm vạch để app đo sân")
            IntroLine("hands.clap", "Đầu và cuối buổi, vỗ ba cái để khớp giờ")
            ClapRhythm()
                .padding(Space.m)
                .frame(maxWidth: .infinity, alignment: .leading)
                .cardSurface()
        }
    }

    private var consent: some View {
        IntroPage("Hỏi trước khi quay người khác") { SymbolScene(symbol: "person.2.fill") } content: {
            IntroLine("person.2", "Nói trước với người cùng sân, sân bên")
            IntroLine("checkmark.circle", "Trước mỗi buổi, app hỏi lại bạn điều này")
            IntroLine("lock.iphone", "Mọi thứ chỉ nằm trên iPhone và Watch")
            MoreText(PrivacyText.paragraphs, title: PrivacyText.title)
        }
    }

    // MARK: Going on

    private var next: some View {
        VStack(spacing: Space.m) {
            PageDots(page: page.rawValue, count: Page.allCases.count)
            Button(page == .consent ? "Bắt đầu dùng" : "Tiếp", action: goOn).buttonStyle(.primary)
        }
    }

    private func goOn() {
        if let next = Page(rawValue: page.rawValue + 1) { withAnimation { page = next } } else { settings.introSeen = true }
    }
}

@MainActor
private struct IntroPage<Picture: View, Content: View>: View {
    let title: String
    let picture: Picture
    let content: Content
    @Environment(\.dynamicTypeSize) private var typeSize

    init(_ title: String, @ViewBuilder picture: () -> Picture, @ViewBuilder content: () -> Content) {
        self.title = title
        self.picture = picture()
        self.content = content()
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Space.l) {
                picture
                    .frame(height: typeSize.isAccessibilitySize ? 140 : 220)
                    .frame(maxWidth: .infinity)
                Text(title).font(.largeTitle.bold()).accessibilityAddTraits(.isHeader)
                content
            }
            .foregroundStyle(Palette.ink)
            .frame(maxWidth: 560, alignment: .leading)
            .padding(.horizontal, Space.l)
            .padding(.top, Space.xl)
            .padding(.bottom, Space.l)
            .frame(maxWidth: .infinity)
        }
    }
}

@MainActor
private struct IntroLine: View {
    let symbol: String
    let text: String
    @ScaledMetric(relativeTo: .body) private var symbolWidth: CGFloat = 28

    init(_ symbol: String, _ text: String) {
        self.symbol = symbol
        self.text = text
    }

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.m) {
            Image(systemName: symbol).foregroundStyle(Palette.accent).frame(width: symbolWidth).accessibilityHidden(true)
            Text(text)
        }
        .font(.body)
    }
}

/// Below the pages, where they never cover text.
@MainActor
private struct PageDots: View {
    let page: Int
    let count: Int

    var body: some View {
        HStack(spacing: Space.s) {
            ForEach(0..<count, id: \.self) { index in
                Circle().fill(index == page ? Palette.accent : Palette.faint.opacity(0.35)).frame(width: 8, height: 8)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Trang \(page + 1) trên \(count)")
    }
}

/// The court of the icon with one sign on it.
@MainActor
private struct SymbolScene: View {
    let symbol: String

    var body: some View {
        CourtScene(ball: nil)
            .overlay {
                Image(systemName: symbol)
                    .font(.system(size: 56, weight: .semibold))
                    .foregroundStyle(Palette.accent)
                    .frame(width: 124, height: 124)
                    .background(Palette.surface, in: Circle())
            }
            .accessibilityHidden(true)
    }
}
