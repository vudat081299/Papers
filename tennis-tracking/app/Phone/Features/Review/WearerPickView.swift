import SwiftUI

/// "Which one is you?" on every frame where the app lost the wearer, one after another.
@MainActor
struct WearerPickView: View {
    @State private var pick: WearerPick
    @Environment(\.dismiss) private var dismiss

    init(model: ReviewModel, url: URL, places: [Double]) {
        self.init(pick: WearerPick(review: model, url: url, places: places))
    }

    init(pick: WearerPick) { _pick = State(initialValue: pick) }

    var body: some View {
        NavigationStack {
            GeometryReader { proxy in
                let isWide = proxy.size.width > proxy.size.height
                let layout = isWide ? AnyLayout(HStackLayout(spacing: 0)) : AnyLayout(VStackLayout(spacing: 0))
                layout {
                    WearerPicture(pick: pick).frame(maxHeight: isWide ? .infinity : nil)
                        // Not under the title, which would be black on black.
                        .background(.black, ignoresSafeAreaEdges: isWide ? [.leading, .bottom] : [])
                    panel(isWide: isWide).frame(maxWidth: isWide ? 340 : .infinity)
                        .dynamicTypeSize(...(isWide ? DynamicTypeSize.xxxLarge : .accessibility5))
                }
            }
            .screenBackground()
            .navigationTitle(pick.places.count > 1 ? "Đâu là bạn? \(pick.index + 1) / \(pick.places.count)" : "Đâu là bạn?")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button(pick.hasReplies ? "Lưu và để sau" : "Để sau") { Task { await pick.finish() } } } }
        }
        // Answers already given are kept through the button, not lost with a swipe.
        .interactiveDismissDisabled(pick.hasReplies)
        .task(id: [Double(pick.index), pick.time]) { await pick.load() }
        .sensoryFeedback(.selection, trigger: pick.chosen) { $1 != nil }
        .onChange(of: pick.isDone) { dismiss() }
    }

    private func panel(isWide: Bool) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: isWide ? Space.m : Space.l) {
                if pick.isOffGround {
                    Notice(.warning, title: "Chỗ này không nằm trên mặt sân", text: "Hãy chạm vào hai bàn chân.")
                }
                WearerFaces(pick: pick, width: isWide ? 60 : 84)
                Text(pick.people.isEmpty ? "Chạm vào chỗ hai bàn chân của bạn." : "Chạm vào bạn. Không có khung quanh bạn thì chạm vào chỗ hai bàn chân.")
                    .font(.subheadline).foregroundStyle(Palette.faint)
                if pick.canUndo { Button("Trả lời lại chỗ trước") { pick.undo() }.buttonStyle(.text).tightTouch() }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(isWide ? Space.m : Space.l)
        }
        .scrollBounceBehavior(.basedOnSize)
        .safeAreaInset(edge: .bottom, spacing: 0) {
            // On its side the phone has no height for two rows of buttons.
            let layout = isWide ? AnyLayout(HStackLayout(spacing: Space.s)) : AnyLayout(VStackLayout(spacing: Space.s))
            VStack(spacing: Space.s) {
                clock
                layout {
                    Button("Đây là tôi") { Task { await pick.confirm() } }.buttonStyle(.primary).disabled(pick.chosen == nil)
                    Button(isWide ? "Không có tôi" : "Không có tôi trong hình") { Task { await pick.answerAbsent() } }.buttonStyle(.secondary)
                        .accessibilityLabel("Không có tôi trong hình")
                }
            }
            .bottomBar()
        }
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
