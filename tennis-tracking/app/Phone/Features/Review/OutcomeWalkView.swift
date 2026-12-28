import Accessibility
import SwiftUI
import TennisCore

/// Goes through strokes without a result: one tap each, and the next clip starts by itself.
@MainActor
struct OutcomeWalkView: View {
    typealias Purpose = OutcomeWalk.Purpose

    @State private var walk: OutcomeWalk
    @State private var clip = ClipPlayer()
    @State private var curve: ClipCurve?
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    init(model: ReviewModel, purpose: Purpose) {
        self.init(walk: OutcomeWalk(review: model, purpose: purpose))
    }

    init(walk: OutcomeWalk) { _walk = State(initialValue: walk) }

    private var model: ReviewModel { walk.review }

    var body: some View {
        NavigationStack {
            content
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .screenBackground()
                .navigationTitle(walk.item == nil ? walk.purpose.title : "Còn \(walk.left)")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar { bar }
        }
        .task { await walk.open() }
        .task(id: model.rows) { await walk.count() }
        .showsStroke(walk.item, of: model, on: clip, curve: $curve)
        .plays(model.videoURL, on: clip)
        .sensoryFeedback(.selection, trigger: walk.chosen) { $1 != nil }
        .sensoryFeedback(.success, trigger: walk.isDone) { $1 }
        .errorAlert("Có lỗi", message: Bindable(model).error)
    }

    @ViewBuilder private var content: some View {
        if let item = walk.item {
            page(item)
        } else if walk.isDone {
            // Large text, or a phone on its side, needs more than the screen.
            ViewThatFits(in: .vertical) {
                finished
                ScrollView { finished }
            }
        } else if model.loadFailed {
            EmptyState("Không đọc được buổi này", text: "Một file trong buổi có thể đã hỏng.") {
                Button("Đóng") { dismiss() }.buttonStyle(.primary)
            }
        } else {
            ProgressView("Đang mở…")
        }
    }

    @ToolbarContentBuilder private var bar: some ToolbarContent {
        ToolbarItem(placement: .cancellationAction) { Button("Xong") { dismiss() } }
        ToolbarItem(placement: .topBarTrailing) { if walk.item != nil { Button("Bỏ qua") { walk.next() } } }
    }

    // MARK: One stroke

    private func page(_ item: StrokeItem) -> some View {
        ClipScreen(clip, frame: model.frameSeconds) {
            SpeedCurve(curve: curve, clip: clip)
        } side: {
            VStack(spacing: Space.s) {
                PagerButton(.previous, isOnPicture: true) { walk.back() }.disabled(!walk.canGoBack).frame(maxWidth: .infinity, alignment: .leading)
                buttons(item, .column)
            }
            .frame(width: 116)
        } details: { size in
            ScrollView {
                about(item)
                    .padding(Space.l)
                    .animation(reduceMotion ? nil : .smooth(duration: 0.25), value: item.id)
            }
            .scrollBounceBehavior(.basedOnSize)
            .safeAreaInset(edge: .bottom, spacing: 0) {
                VStack(alignment: .leading, spacing: 0) {
                    // The tallest buttons that still leave room for the words on a small phone.
                    buttons(item, .grid(height: size.height < 620 ? Touch.field : 80))
                    PagerButton(.previous) { walk.back() }.disabled(!walk.canGoBack)
                }
                .padding(.horizontal, Space.l)
                .padding(.top, Space.s)
                .background(Palette.background.ignoresSafeArea(edges: .bottom))
            }
        }
    }

    private func about(_ item: StrokeItem) -> some View {
        VStack(alignment: .leading, spacing: Space.m) {
            StrokeHeading(item: item, detail: "\(Format.clock(item.minute * 60)) · \(item.namedBy)") {
                KindMenu(title: "Sai loại", current: item.kind, onReject: { change(to: nil) }, onPick: { change(to: $0) })
            }
            .id(item.id)
            .transition(.opacity)
            if let goal = walk.goal {
                GoalBar(title: "Tới lần tính sau", done: goal.done, goal: goal.total)
            } else if walk.purpose == .forehands, !walk.note.isEmpty {
                Text(walk.note).font(.footnote)
            }
            OutcomeRuleLine(first: walk.note)
        }
    }

    private func buttons(_ item: StrokeItem, _ arrangement: OutcomeButtons.Arrangement) -> some View {
        OutcomeButtons(arrangement: arrangement, selected: walk.chosen ?? item.outcome) { outcome in
            Task { if let spoken = await walk.choose(outcome) { announce(spoken) } }
        }
    }

    private func change(to kind: StrokeKind?) { Task { await walk.change(to: kind) } }

    /// The next stroke comes by itself, so VoiceOver has to say that it did.
    private func announce(_ text: String) {
        var words = AttributedString(text)
        words.accessibilitySpeechAnnouncementPriority = .high
        AccessibilityNotification.Announcement(words).post()
    }

    // MARK: The end

    /// What the taps have brought, and the missed strokes to watch: that is what the player came for.
    @ViewBuilder private var finished: some View {
        let tally = walk.tally
        if tally.recorded == 0 {
            EmptyState("Không còn cú nào cần ghi kết quả", text: walk.note) { more(isMain: true) }
        } else {
            VStack(spacing: Space.l) {
                Card("\(walk.purpose.title): xong") {
                    OutcomeSummary(tally: tally)
                    if !walk.note.isEmpty { Text(walk.note).font(.footnote).foregroundStyle(Palette.faint) }
                }
                if !tally.misses.isEmpty {
                    NavigationLink { ReelView(model: model, items: tally.misses) } label: {
                        Label("Xem lại \(tally.misses.count) cú hỏng", systemImage: "play.fill")
                    }
                    .buttonStyle(.primary)
                }
                more(isMain: tally.misses.isEmpty)
            }
            .frame(maxWidth: 560)
            .padding(Space.l)
            .frame(maxHeight: .infinity, alignment: .top)
        }
    }

    @ViewBuilder private func more(isMain: Bool) -> some View {
        if walk.others > 0 { Button("Ghi kết quả \(walk.others) cú khác") { walk.start(.others) }.buttonStyle(.secondary) }
        if isMain { Button("Đóng") { dismiss() }.buttonStyle(.primary) }
    }
}
