import SwiftUI
import TennisCore

/// First run: what the app answers and the three steps to it, which hand holds the racket, how to set up, whose consent every session needs.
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
        TabView(selection: $page) {
            idea.tag(Page.idea)
            hands.tag(Page.hands)
            setup.tag(Page.setup)
            consent.tag(Page.consent)
        }
        .tabViewStyle(.page(indexDisplayMode: .never))
        .safeAreaInset(edge: .bottom, spacing: 0) { next.bottomBar() }
        // Behind the clock of the phone, which the pages do not reach.
        .background { VStack(spacing: 0) { Palette.nightEdge; Palette.background }.ignoresSafeArea() }
        .environment(\.isBelowBand, true)
        .interactiveDismissDisabled()
    }

    // MARK: Pages

    private var idea: some View {
        IntroPage("Chào bạn", "Bạn hay hỏng cú khi nào?") {
            ZStack {
                GoalRing(share: 0)
                RingNumber("\(TennisConfig.missMinTotal)", "cú thuận tay cho câu trả lời đầu tiên").frame(width: 124)
            }
        } content: {
            IntroStep("iphone.gen3", "Đặt iPhone sau góc sân", "App chỉ chỗ đặt và vạch sân")
            IntroStep("applewatch", "Đeo Watch rồi chơi", "App tự tìm ra từng cú. Vừa hỏng? Bấm Mark")
            IntroStep("hand.tap", "Chấm vào hay hỏng", "Chỉ cần bấm cú hỏng")
            PagePart("Rồi app trả lời") {
                Text("Bạn hỏng nhiều hơn khi đang chạy hay khi đã đứng lại, cuối buổi có hỏng nhiều hơn không, và đổi cách đánh có đỡ hỏng không.")
                    .font(.subheadline).foregroundStyle(Palette.faint)
            }
        }
    }

    private var hands: some View {
        IntroPage("Trước buổi đầu tiên", "Bạn cầm vợt tay nào?") { IntroSymbol(name: "applewatch") } content: {
            PagePart(isFirst: true) { HandPickers(racket: $settings.racketHand, watch: $settings.watchWrist) }
            PagePart {
                Text("Đeo Watch ở tay cầm vợt là tốt nhất. Một buổi chỉ một người đeo.").font(.subheadline).foregroundStyle(Palette.faint)
            }
        }
    }

    private var setup: some View {
        IntroPage("Mỗi buổi chơi", "Đặt máy và vỗ tay") {
            CameraPlaceScene(hand: settings.racketHand, place: settings.cameraPlace).environment(\.colorScheme, .dark)
        } content: {
            Choice("Chỗ đặt máy", CameraPlace.allCases.map { ($0, $0.title) }, selection: $settings.cameraPlace).padding(.bottom, Space.s)
            if settings.cameraPlace == .corner {
                IntroStep("ruler", "Sau \(side.title().lowercased())", "Phía thuận tay, cao quá đầu. Thấy bóng rơi đâu")
            } else {
                IntroStep("ruler", "Cạnh \(side.title(.net).lowercased()) lưới, cao 2–3 m",
                          "Trên chân máy hoặc gậy nối. Thấy rõ động tác, không thấy bóng rơi đâu")
            }
            IntroStep("viewfinder", "Kéo khung sân vào vạch thật", "Để app đo sân")
            IntroStep("hands.clap", "Vỗ ba cái, đầu và cuối buổi", "Để hai máy khớp giờ")
            ClapRhythm().padding(.vertical, Space.s)
        }
    }

    private var side: CourtGuide.Corner { .forehand(of: settings.racketHand) }

    private var consent: some View {
        IntroPage("Trước khi quay", "Hỏi người cùng sân") { IntroSymbol(name: "person.2.fill") } content: {
            IntroStep("person.2", "Nói trước với họ", "Cả người ở sân bên cạnh")
            IntroStep("checkmark.circle", "App nhắc lại mỗi buổi", "Bạn xác nhận rồi mới quay được")
            IntroStep("lock.iphone", "Video ở lại trong máy", "Số liệu chỉ lên web khi bạn đăng nhập và đồng ý")
            MoreText(PrivacyText.paragraphs, title: PrivacyText.title).padding(.top, Space.m)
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

/// A question or a task on the dark top with its picture, and the short words about it below.
@MainActor
private struct IntroPage<Picture: View, Content: View>: View {
    let topic: String
    let title: String
    let picture: Picture
    let content: Content

    init(_ topic: String, _ title: String, @ViewBuilder picture: () -> Picture, @ViewBuilder content: () -> Content) {
        self.topic = topic
        self.title = title
        self.picture = picture()
        self.content = content()
    }

    var body: some View {
        HeroPage {
            VStack(spacing: Space.l) {
                HeroTitle(topic, title)
                picture.frame(height: 190)
            }
            .padding(.horizontal, Space.page)
            .padding(.top, Space.l)
        } content: {
            content
        }
    }
}

/// One thing to do: its sign on a dark tile, what, and a few words about it.
@MainActor
private struct IntroStep: View {
    let symbol: String
    let title: String
    let detail: String

    init(_ symbol: String, _ title: String, _ detail: String) { (self.symbol, self.title, self.detail) = (symbol, title, detail) }

    var body: some View {
        StepRow(title, detail, weight: .regular) {
            Image(systemName: symbol).font(.system(size: 24, weight: .semibold)).foregroundStyle(Palette.nightJade)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(Palette.night)
        }
        .padding(.vertical, Space.s)
    }
}

@MainActor
private struct IntroSymbol: View {
    let name: String

    var body: some View {
        Image(systemName: name).font(.system(size: 64, weight: .semibold)).foregroundStyle(Palette.nightJade)
            .frame(width: 150, height: 150)
            .background(Palette.nightGlass, in: Circle())
            .accessibilityHidden(true)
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
                Circle().fill(index == page ? Palette.accent : Palette.muted).frame(width: 8, height: 8)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Trang \(page + 1) trên \(count)")
    }
}
