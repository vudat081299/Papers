import Accessibility
import SwiftUI
import TennisCore

/// Goes through strokes without a result: one tap each, and the next clip starts by itself.
@MainActor
struct OutcomeWalkView: View {
    typealias Purpose = OutcomeWalk.Purpose

    @State private var walk: OutcomeWalk
    @State private var clip = ClipPlayer()
    /// Stays as it is for the next stroke, so that nobody has to come closer again and again.
    @State private var framing = PictureFraming.whole
    @State private var showsRules = false
    @Environment(\.dismiss) private var dismiss

    init(model: ReviewModel, purpose: Purpose) { self.init(walk: OutcomeWalk(review: model, purpose: purpose)) }

    init(walk: OutcomeWalk) { _walk = State(initialValue: walk) }

    private var model: ReviewModel { walk.review }

    var body: some View {
        NavigationStack {
            content
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .nightNavigation(walk.item == nil ? "" : "Còn \(walk.left) cú")
                .toolbar { bar }
        }
        .task { await walk.open() }
        .task(id: model.rows) { await walk.count() }
        .onChange(of: walk.item?.id, initial: true) { clip.show(walk.item.flatMap(model.clip)) }
        .plays(model.videoURL, on: clip)
        .sensoryFeedback(.selection, trigger: walk.chosen) { $1 != nil }
        .sensoryFeedback(.success, trigger: walk.stage == .done) { $1 }
        .sheet(isPresented: $showsRules) { TextSheet(title: OutcomeRules.title, paragraphs: ([walk.note] + OutcomeRules.paragraphs).filter { !$0.isEmpty }) }
        .errorAlert("Có lỗi", message: Bindable(model).error)
    }

    @ViewBuilder private var content: some View {
        switch walk.stage {
        case .asking(let item): asking(item)
        case .done:
            OutcomeWalkEnd(title: walk.purpose.title, tally: walk.tally, note: walk.note, goal: walk.goal, others: walk.others,
                           onOthers: { walk.start(.others) }, onClose: { dismiss() }) { ReelView(model: model, items: walk.tally.misses) }
        case .unreadable:
            onDark { EmptyState("Không đọc được buổi này", text: "Một file trong buổi có thể đã hỏng.") { Button("Đóng") { dismiss() }.buttonStyle(.onNight) } }
        case .opening: onDark { ProgressView("Đang mở…") }
        }
    }

    private func onDark<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
        content().frame(maxWidth: .infinity, maxHeight: .infinity).background { NightGround().ignoresSafeArea() }.environment(\.colorScheme, .dark)
    }

    @ToolbarContentBuilder private var bar: some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) { Button { dismiss() } label: { BarIcon("xmark") }.accessibilityLabel("Đóng") }
        ToolbarItem(placement: .topBarTrailing) { if walk.item != nil { menu } }
    }

    private var menu: some View {
        Menu {
            Button("Bỏ qua cú này", systemImage: "forward.end") { walk.next() }
            Button(OutcomeRules.title, systemImage: "questionmark.circle") { showsRules = true }
        } label: { BarIcon("ellipsis") }
            .accessibilityLabel("Thêm")
    }

    // MARK: One stroke

    private func asking(_ item: StrokeItem) -> some View {
        ClipScreen(clip, frame: model.frameSeconds, focus: model.landingFocus(item), framing: $framing) {
            EmptyView()
        } side: {
            VStack(spacing: Space.s) {
                OutcomeButtons(arrangement: .column, selected: walk.chosen ?? item.outcome, onTap: choose)
                Button("Cú trước") { walk.back() }.buttonStyle(.text(Palette.onNight)).disabled(!walk.canGoBack)
            }
            .frame(width: 124)
        } page: {
            OutcomeQuestion(item: item, selected: walk.chosen ?? item.outcome, canGoBack: walk.canGoBack, onResult: choose, onBack: walk.back,
                            onRules: { showsRules = true }, onKind: { kind in Task { await walk.change(to: kind) } })
        }
        .safeAreaInset(edge: .top, spacing: 0) { WalkProgress(share: walk.share) }
    }

    private func choose(_ outcome: ShotOutcome) {
        Task { if let spoken = await walk.choose(outcome) { announce(spoken) } }
    }

    /// The next stroke comes by itself, so VoiceOver has to say that it did.
    private func announce(_ text: String) {
        var words = AttributedString(text)
        words.accessibilitySpeechAnnouncementPriority = .high
        AccessibilityNotification.Announcement(words).post()
    }
}

@MainActor
private struct WalkProgress: View {
    let share: Double

    var body: some View {
        GeometryReader { proxy in Capsule().fill(Palette.onNight).frame(width: proxy.size.width * share) }
            .frame(height: 5)
            .background(Palette.onNight.opacity(0.22), in: Capsule())
            .clipShape(Capsule())
            .padding(.horizontal, Space.page)
            .padding(.bottom, Space.m)
            .background(Palette.scrim)
            .accessibilityElement()
            .accessibilityLabel("Đã chấm \(Format.percent(share))")
    }
}
