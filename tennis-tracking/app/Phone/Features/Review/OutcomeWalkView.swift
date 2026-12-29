import Accessibility
import SwiftUI
import TennisCore

/// Goes through strokes without a result: a tap for a miss, none for a ball in, and the next clip starts by itself.
/// Whatever is asked over the clip stops it, and is about the stroke that was on screen then.
@MainActor
struct OutcomeWalkView: View {
    typealias Purpose = OutcomeWalk.Purpose

    @State private var walk: OutcomeWalk
    @State private var clip = ClipPlayer()
    /// Stays as it is for the next stroke, so that nobody has to come closer again and again.
    @State private var framing = PictureFraming.whole
    @State private var asks: Question?
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityVoiceOverEnabled) private var isVoiceOverOn

    private enum Question: Equatable { case rules, kind(StrokeItem), more(StrokeItem) }

    /// Seconds after the hit in which nobody can know yet where the ball lands.
    private static let flight = 0.3

    /// A clip is shown again when it may repeat now.
    private struct Showing: Equatable {
        let stroke: String?
        let repeats: Bool
    }

    init(model: ReviewModel, purpose: Purpose) { self.init(walk: OutcomeWalk(review: model, purpose: purpose)) }

    init(app: AppModel, sessionID: String, purpose: Purpose) { self.init(model: ReviewModel(app: app, sessionID: sessionID), purpose: purpose) }

    init(walk: OutcomeWalk) { _walk = State(initialValue: walk) }

    private var model: ReviewModel { walk.review }

    var body: some View {
        NavigationStack {
            content
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .nightNavigation(walk.item == nil ? "" : "Còn \(walk.left) cú", band: walk.item == nil ? Palette.nightEdge : Palette.scrim)
                .toolbar { bar }
        }
        .task {
            walk.needsEveryTap = isVoiceOverOn
            await walk.open()
        }
        .task(id: model.rows) { await walk.count() }
        .onChange(of: Showing(stroke: walk.item?.id, repeats: !walk.goesOnByItself), initial: true) {
            clip.show(walk.item.flatMap(model.clip).map { [$0] } ?? [], loops: !walk.goesOnByItself)
        }
        // Only a new time counts: the last one of the clip before may lie behind the hit of this one.
        .onChange(of: clip.time) { _, time in
            if let hit = walk.item.flatMap(model.videoTime), time >= hit + Self.flight { walk.ballWasHit() }
        }
        .onChange(of: asks) { before, now in
            walk.isInterrupted = now != nil
            if now != nil { clip.pause() } else if before != nil, walk.item != nil { clip.play() }
        }
        .task(id: clip.finishes) { if clip.finishes > 0 { await walk.clipEnded { clip.isAtEnd } } }
        .plays(model.videoURL, on: clip)
        .sensoryFeedback(.selection, trigger: walk.chosen) { $1 != nil }
        .sensoryFeedback(.success, trigger: walk.stage == .done) { $1 }
        .sheet(isPresented: isAsking { $0 == .rules }) {
            TextSheet(title: OutcomeRules.title, paragraphs: ([walk.note] + OutcomeRules.paragraphs).filter { !$0.isEmpty })
        }
        .confirmationDialog("Cú này là gì?", isPresented: isAsking { if case .kind = $0 { true } else { false } }, titleVisibility: .visible) { kinds }
        .confirmationDialog("Thêm", isPresented: isAsking { if case .more = $0 { true } else { false } }) { more }
        .errorAlert("Có lỗi", message: Bindable(model).error)
    }

    @ViewBuilder private var content: some View {
        switch walk.stage {
        case .asking(let item): asking(item)
        case .done:
            if walk.untapped.isEmpty {
                OutcomeWalkEnd(undo: walk.lastStep?.text, onUndo: undo, title: walk.purpose.title, tally: walk.tally, rates: walk.rates,
                               note: walk.note, goal: walk.goal, others: walk.others, onOthers: { Task { await walk.start(.others) } }, onClose: { dismiss() }) { ReelView(model: model, items: walk.tally.misses) }
            } else {
                UntappedPage(strokes: walk.untapped, undo: walk.lastStep?.text, onUndo: undo, onLanded: { Task { await walk.confirmLanded() } },
                             onJudge: walk.judge)
            }
        case .unreadable:
            EmptyState("Không đọc được buổi này", text: "Một file trong buổi có thể đã hỏng.") { Button("Đóng") { dismiss() }.buttonStyle(.onNight) }
                .nightScreen()
        case .opening: LoadingTop("Đang mở…")
        }
    }

    @ToolbarContentBuilder private var bar: some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) { Button(action: close) { BarIcon("xmark") }.accessibilityLabel("Đóng") }
        ToolbarItem(placement: .topBarTrailing) {
            if let item = walk.item { Button { asks = .more(item) } label: { BarIcon("ellipsis") }.accessibilityLabel("Thêm") }
        }
    }

    /// What was seen so far is asked about first.
    private func close() { if walk.item != nil, !walk.untapped.isEmpty { walk.stop() } else { dismiss() } }

    // MARK: Questions over the clip

    /// Closing one by a tap beside it answers nothing.
    private func isAsking(_ which: @escaping (Question) -> Bool) -> Binding<Bool> {
        Binding(get: { asks.map(which) ?? false }, set: { if !$0, asks.map(which) == true { asks = nil } })
    }

    @ViewBuilder private var kinds: some View {
        if case .kind(let item) = asks {
            ForEach(StrokeKind.playable.filter { $0 != item.kind }, id: \.self) { kind in
                Button(kind.title) { Task { await walk.change(to: kind, for: item) } }
            }
            Button("Không phải cú đánh", role: .destructive) { Task { await walk.change(to: nil, for: item) } }
        }
    }

    @ViewBuilder private var more: some View {
        if walk.canTapOnlyMisses {
            Button(walk.taps.isOn ? "Bấm cho từng cú" : "Chỉ bấm cú hỏng") { walk.tapOnlyMisses(!walk.taps.isOn) }
        }
        Button("Bỏ qua cú này") { walk.next() }
    }

    private func undo() { Task { await walk.undo() } }

    // MARK: One stroke

    private func asking(_ item: StrokeItem) -> some View {
        ClipScreen(clip, frame: model.frameSeconds, focus: model.landingFocus(item), framing: $framing) {
            EmptyView()
        } side: {
            VStack(spacing: Space.s) {
                Text(walk.isLate ? "Cho cú trước" : "Cho cú này").font(.footnote.weight(.semibold)).foregroundStyle(Palette.onNight)
                OutcomeButtons(arrangement: .column, selected: walk.chosen ?? walk.target?.outcome, onTap: choose)
                HStack(spacing: 0) {
                    Button("Cú trước") { walk.back() }.disabled(!walk.canGoBack)
                    Button("Hoàn tác", action: undo).disabled(walk.lastStep == nil)
                }
                .buttonStyle(.text(Palette.onNight))
                .minimumScaleFactor(0.7)
            }
            .frame(width: 124)
        } page: {
            OutcomeQuestion(item: walk.target ?? item, tapsOnlyMisses: walk.goesOnByItself, isLandingUnseen: model.isLandingUnseen(item), isLate: walk.isLate,
                            undo: walk.lastStep?.text, selected: walk.chosen ?? walk.target?.outcome, canGoBack: walk.canGoBack, onResult: choose,
                            onBack: walk.back, onRules: { asks = .rules }, onUndo: undo, onWrongKind: { asks = .kind(walk.target ?? item) })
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
