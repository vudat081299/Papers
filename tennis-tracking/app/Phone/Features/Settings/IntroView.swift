import SwiftUI
import TennisCore

/// First run: what the app does, how to set up, whose consent is needed, which hand wears the Watch.
@MainActor
struct IntroView: View {
    enum Page: Int, CaseIterable { case idea, setup, consent, hands }

    @Bindable var settings: AppSettings
    @State private var page: Page
    @State private var agreed = false

    init(settings: AppSettings, page: Page = .idea) {
        self.settings = settings
        _page = State(initialValue: page)
    }

    var body: some View {
        VStack(spacing: 0) {
            TabView(selection: $page) {
                idea.tag(Page.idea)
                setup.tag(Page.setup)
                consent.tag(Page.consent)
                hands.tag(Page.hands)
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

    private var setup: some View {
        IntroPage("Đặt máy và vỗ tay") { CameraPlaceScene() } content: {
            IntroLine("ruler", "Sau góc phía thuận tay, cao quá đầu")
            IntroLine("viewfinder", "Chạm các giao điểm vạch để app đo sân")
            IntroLine("hands.clap", "Đầu và cuối buổi, vỗ ba cái để khớp giờ")
            ClapRhythm()
                .padding(Space.m)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Palette.surface, in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
        }
    }

    private var consent: some View {
        IntroPage("Hỏi trước khi quay người khác") { SymbolScene(symbol: "person.2.fill") } content: {
            IntroLine("person.2", "Nói trước với người cùng sân, sân bên")
            IntroLine("lock.iphone", "Mọi thứ chỉ nằm trên iPhone và Watch")
            MoreText(PrivacyText.paragraphs, title: PrivacyText.title)
            Toggle("Tôi sẽ hỏi và chỉ quay khi mọi người đồng ý", isOn: $agreed)
                .font(.body.weight(.semibold))
                .padding(Space.l)
                .background(Palette.surface, in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
        }
    }

    private var hands: some View {
        IntroPage("Bạn cầm vợt tay nào?") { SymbolScene(symbol: "applewatch") } content: {
            Card { HandPickers(racket: $settings.racketHand, watch: $settings.watchWrist) }
            IntroLine("applewatch", "Đeo Watch ở tay cầm vợt là tốt nhất")
            IntroLine("person", "Một buổi chỉ một người đeo")
        }
    }

    // MARK: Going on

    /// Pages can be swiped, so the last one can be reached without the consent of the third.
    private var next: some View {
        VStack(spacing: Space.m) {
            PageDots(page: page.rawValue, count: Page.allCases.count)
            if page == .consent, !agreed { hint("Bật mục trên để tiếp") }
            if page == .hands, !agreed { hint("Còn một điều cần bạn đồng ý ở trang trước") }
            Button(nextTitle, action: goOn)
                .buttonStyle(.primary)
                .disabled(page == .consent && !agreed)
        }
    }

    private var nextTitle: String {
        guard page == .hands else { return "Tiếp" }
        return agreed ? "Bắt đầu dùng" : "Về trang trước"
    }

    private func hint(_ text: String) -> some View {
        Text(text).font(.subheadline.weight(.semibold)).foregroundStyle(Palette.warning).multilineTextAlignment(.center)
    }

    private func goOn() {
        switch page {
        case .hands where agreed: settings.introSeen = true
        case .hands: withAnimation { page = .consent }
        default: withAnimation { page = Page(rawValue: page.rawValue + 1) ?? .hands }
        }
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
                    .foregroundStyle(Palette.ball)
                    .frame(width: 124, height: 124)
                    .background(Palette.courtOutside, in: Circle())
            }
            .accessibilityHidden(true)
    }
}
