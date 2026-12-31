import SwiftUI

/// "Which one is you?" on every frame where the app lost the wearer, one after another.
@MainActor
struct WearerPickView: View {
    @State private var pick: WearerPick
    @State private var asksToSkip = false
    @Environment(\.dismiss) private var dismiss

    init(model: ReviewModel, url: URL, places: [Double]) {
        self.init(pick: WearerPick(review: model, url: url, places: places))
    }

    init(pick: WearerPick) { _pick = State(initialValue: pick) }

    var body: some View {
        NavigationStack {
            GeometryReader { proxy in
                if proxy.size.width > proxy.size.height { lying } else { upright }
            }
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button(pick.hasReplies ? "Lưu và để sau" : "Để sau") { Task { await pick.finish() } }.tint(Palette.onNight) } }
        }
        // Answers already given are kept through the button, not lost with a swipe.
        .interactiveDismissDisabled(pick.hasReplies)
        .task(id: [Double(pick.index), pick.time]) { await pick.load() }
        .sensoryFeedback(.selection, trigger: pick.chosen) { $1 != nil }
        .onChange(of: pick.isDone) { dismiss() }
        .asksToSkipPlaces($asksToSkip) { await pick.skip() }
    }

    private var place: String { pick.places.count > 1 ? "Đâu là bạn? \(pick.index + 1) trên \(pick.places.count)" : "Đâu là bạn?" }

    private var upright: some View {
        HeroPage {
            VStack(spacing: Space.m) {
                VStack(alignment: .leading, spacing: Space.s) {
                    Text(pick.holdsUpAnalysis ? "Chạm vào bạn để app làm tiếp" : "Chạm vào bạn").font(.largeTitle.bold()).tracking(-0.8).accessibilityAddTraits(.isHeader)
                    Text(pick.holdsUpAnalysis ? "App đang dừng để chờ bạn." : "Tới khi bạn trả lời, vị trí ở những chỗ này để trống.")
                        .font(.subheadline.weight(.medium)).foregroundStyle(Palette.onNightFaint)
                }
                .fixedSize(horizontal: false, vertical: true)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, Space.page)
                WearerPicture(pick: pick).padding(.horizontal, Space.l)
                Text("Người nhỏ quá thì chụm hai ngón để phóng to").font(.subheadline.weight(.medium)).multilineTextAlignment(.center)
                    .padding(.horizontal, Space.page)
            }
            .padding(.top, Space.s)
        } content: {
            answers(faceWidth: 84)
        }
        .safeAreaInset(edge: .bottom, spacing: 0) {
            VStack(spacing: Space.s) {
                clock
                confirm
            }
            .bottomBar()
        }
        .tint(Palette.accent)
        .nightNavigation(place)
    }

    /// The picture as large as it gets, everything else beside it.
    private var lying: some View {
        HStack(spacing: 0) {
            // Not under the title, which would be black on black.
            WearerPicture(pick: pick).padding(Space.m).frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(Palette.scrim, ignoresSafeAreaEdges: [.leading, .bottom])
            ScrollView { VStack(alignment: .leading, spacing: 0) { answers(faceWidth: 60) }.padding(Space.m) }
                .scrollBounceBehavior(.basedOnSize)
                .safeAreaInset(edge: .bottom, spacing: 0) {
                    VStack(spacing: Space.s) {
                        clock
                        confirm
                    }
                    .bottomBar()
                }
                .frame(maxWidth: 340)
                .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
        }
        .foregroundStyle(Palette.ink)
        .screenBackground()
        .bandNavigation(place)
    }

    @ViewBuilder private func answers(faceWidth: CGFloat) -> some View {
        VStack(alignment: .leading, spacing: Space.m) {
            if pick.isOffGround {
                Notice(.warning, title: "Chỗ này không nằm trên mặt sân", text: "Hãy chạm vào hai bàn chân.")
            }
            WearerFaces(pick: pick, width: faceWidth)
            Text(pick.people.isEmpty ? "Chạm vào chỗ hai bàn chân của bạn." : "Không có khung quanh bạn thì chạm vào chỗ hai bàn chân.")
                .font(.subheadline).foregroundStyle(Palette.faint)
            Button("Không có tôi trong hình này") { Task { await pick.answerAbsent() } }.buttonStyle(.secondary)
            if pick.canUndo { Button("Trả lời lại chỗ trước") { pick.undo() }.buttonStyle(.text).frame(maxWidth: .infinity) }
        }
        .padding(.bottom, Space.m)
        PagePart("Vì sao phải hỏi?") {
            Text("Trong hình có thể có nhiều người. App chỉ đo chỗ đứng của đúng bạn, chỗ nào không chắc thì hỏi.")
                .font(.subheadline).foregroundStyle(Palette.faint)
            Button("Bỏ qua, chỉ xem các cú") { asksToSkip = true }.buttonStyle(.text).frame(maxWidth: .infinity)
        }
    }

    private var confirm: some View {
        Button("Đây là tôi") { Task { await pick.confirm() } }.buttonStyle(.primary).disabled(pick.chosen == nil)
    }

    /// Other moments of the video, when the players cannot be told apart in this one.
    private var clock: some View {
        HStack(spacing: 0) {
            jump("gobackward.10", "Lùi 10 giây", -10).disabled(!pick.canGoBack)
            step("−1 giây", -1).disabled(!pick.canGoBack)
            Spacer(minLength: 0)
            Text(Format.clock(pick.time - pick.review.videoStart)).font(.title3.weight(.semibold).monospacedDigit()).foregroundStyle(Palette.ink)
            Spacer(minLength: 0)
            step("+1 giây", 1)
            jump("goforward.10", "Tiến 10 giây", 10)
        }
    }

    private func step(_ title: String, _ seconds: Double) -> some View {
        Button(title) { pick.move(seconds) }.buttonStyle(.text)
    }

    private func jump(_ symbol: String, _ title: String, _ seconds: Double) -> some View {
        Button { pick.move(seconds) } label: { Image(systemName: symbol).font(.title3).frame(width: Touch.small) }
            .buttonStyle(.text)
            .accessibilityLabel(title)
    }
}
