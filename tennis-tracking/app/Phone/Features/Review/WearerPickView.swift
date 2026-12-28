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
                    panel.frame(maxWidth: isWide ? 340 : .infinity)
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

    private var panel: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Space.l) {
                if pick.isOffGround {
                    Notice(.warning, title: "Chỗ này không nằm trên mặt sân", text: "Hãy chạm vào hai bàn chân.")
                }
                WearerFaces(pick: pick)
                Text(pick.people.isEmpty ? "Chạm vào chỗ hai bàn chân của bạn." : "Chạm vào bạn. Không có khung quanh bạn thì chạm vào chỗ hai bàn chân.")
                    .font(.subheadline).foregroundStyle(Palette.faint)
                clock
            }
            .padding(Space.l)
        }
        .scrollBounceBehavior(.basedOnSize)
        .safeAreaInset(edge: .bottom, spacing: 0) {
            VStack(spacing: Space.s) {
                Button("Đây là tôi") { Task { await pick.confirm() } }.buttonStyle(.primary).disabled(pick.chosen == nil)
                Button("Không có tôi trong hình") { Task { await pick.answerAbsent() } }.buttonStyle(.secondary)
            }
            .padding(Space.l)
            .background(Palette.background.ignoresSafeArea(edges: .bottom))
        }
    }

    /// Other moments of the video, when the players cannot be told apart in this one.
    private var clock: some View {
        HStack(spacing: 0) {
            jump("gobackward.10", "Lùi 10 giây", -10).disabled(!pick.canGoBack)
            jump("gobackward", "Lùi 1 giây", -1).disabled(!pick.canGoBack)
            Spacer(minLength: 0)
            Text(Format.clock(pick.time - pick.review.videoStart)).font(.title3.weight(.semibold).monospacedDigit()).foregroundStyle(Palette.ink)
            Spacer(minLength: 0)
            jump("goforward", "Tiến 1 giây", 1)
            jump("goforward.10", "Tiến 10 giây", 10)
        }
    }

    private func jump(_ symbol: String, _ title: String, _ seconds: Double) -> some View {
        Button { pick.move(seconds) } label: { Image(systemName: symbol).font(.title3).frame(width: Touch.small) }
            .buttonStyle(.text)
            .accessibilityLabel(title)
    }
}
