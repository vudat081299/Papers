import SwiftUI
import TennisCore

/// What opens from the page of a session.
enum SessionRoute: Hashable {
    case strokes(title: String, StrokeFilter)
    /// One stroke, and the ones to page through from it.
    case stroke(String, among: [String])
    case reel([String])
    case rejected, quality, health
    /// The parts with a ball in play, from this one on.
    case plays(Int?)

    static func strokes(of kind: StrokeKind) -> SessionRoute { .strokes(title: kind.title, StrokeFilter(kinds: [kind])) }
}

/// One session: every stroke on the court, the share of balls in, and below where they were missed and how fast.
@MainActor
struct SessionPage: View {
    let model: ReviewModel
    let bundle: SessionBundle
    let onOpen: (SessionRoute) -> Void
    let onRecord: (OutcomeWalkView.Purpose) -> Void
    let onRequest: (AnalysisRequest) -> Void
    let onHands: () -> Void
    let onNameDrill: () -> Void

    @State private var choice: CourtChoice
    @State private var selected: String?
    @State private var comparisons: [SessionComparison]?

    init(model: ReviewModel, bundle: SessionBundle, selected: String? = nil, onOpen: @escaping (SessionRoute) -> Void, onRecord: @escaping (OutcomeWalkView.Purpose) -> Void,
         onRequest: @escaping (AnalysisRequest) -> Void, onHands: @escaping () -> Void, onNameDrill: @escaping () -> Void) {
        self.model = model
        self.bundle = bundle
        self.onOpen = onOpen
        self.onRecord = onRecord
        self.onRequest = onRequest
        self.onHands = onHands
        self.onNameDrill = onNameDrill
        _choice = State(initialValue: CourtChoice(for: model.items))
        _selected = State(initialValue: selected)
    }

    private struct Basis: Equatable {
        let rows: [ShotRow]
        let drill: String?
    }

    var body: some View {
        let map = CourtMap(model.items, showing: choice)
        let actions = SessionAction.all(model.items)
        let sources = DataSources(bundle)
        HeroPage {
            if model.items.contains(where: { $0.place != nil }) { court(map) } else { ring }
        } content: {
            news(isMain: actions.isEmpty)
            // What is missing explains the empty places below it.
            if !sources.isComplete { data(sources) }
            SessionResultsPart(items: model.items, map: map, choice: choice, facts: model.card?.facts, isFirst: story == nil && sources.isComplete,
                               hasVideo: bundle.hasVideo, isUnverified: bundle.hasVideo && bundle.sync?.status == .unverified, isReadOnly: model.isReadOnly, otherActions: Array(actions.dropFirst()), onOpen: onOpen, onAction: run)
            details
            if sources.isComplete { data(sources) }
        }
        .mainAction(isShown: !actions.isEmpty) { if let action = actions.first { Button { run(action) } label: { Label(action.title, systemImage: action.symbol) } } }
        .task(id: Basis(rows: model.rows, drill: bundle.info.drill)) { comparisons = await model.comparisons() }
        .onChange(of: SessionSummary.counts(model.rows)) { _, counts in
            // A correction can empty the chosen kind.
            if let kind = choice.kind, counts[kind] == nil { choice = CourtChoice(for: model.items) }
        }
    }

    // MARK: Top

    private func court(_ map: CourtMap) -> some View {
        VStack(spacing: Space.m) {
            CourtStageView(map: map, selected: $selected, film: film) { item in onOpen(.stroke(item.id, among: map.spots.map(\.id))) }
            CourtFilterBar(choice: $choice, kinds: StrokeKind.occurring(in: model.items), hasResults: model.items.contains { $0.outcome != nil })
        }
    }

    private var ring: some View {
        SessionRingHero(minutes: SessionMinutes(bundle, items: model.items)).padding(.top, Space.s)
    }

    private func film(_ item: StrokeItem) -> StrokePreview.Film? {
        guard item.isFilmed, let url = model.videoURL, let second = model.videoTime(of: item) else { return nil }
        return StrokePreview.Film(url: url, second: second)
    }

    // MARK: Page

    /// Without a film the tags in `data` say it.
    private var story: AnalysisStory? { model.story.flatMap { $0.state == .noVideo ? nil : $0 } }

    /// What the analysis or the declared hands ask. Nothing when all is well.
    @ViewBuilder private func news(isMain: Bool) -> some View {
        if let story { AnalysisPart(story: story, isMain: isMain, onRequest: onRequest) }
        let clashing = model.clashing
        if !clashing.isEmpty {
            VStack(alignment: .leading, spacing: Space.xs) {
                Notice(.warning, title: "\(clashing.count) cú sửa khác nhau", text: "Máy này và web ghi khác nhau. Mở từng cú để xem app đang dùng bên nào và chọn lại nếu chưa đúng.")
                Button("Xem") { onOpen(.stroke(clashing[0], among: clashing)) }.buttonStyle(.text).padding(.horizontal, Space.m)
            }
            .padding(.bottom, Space.m)
        }
        if !model.isReadOnly, let check = HandCheck(info: bundle.info, work: bundle.work, items: model.items) {
            HandQuestion(check: check, onOpen: onHands) { Task { await model.confirmHands() } }.padding(.bottom, Space.m)
        }
    }

    @ViewBuilder private var details: some View {
        let shown = choice.ofKind(model.items)
        if let plays = model.plays { PlaysPart(model: model, timeline: plays, onOpen: onOpen) }
        if let line = heartLine(shown) { HeartPart(line: line, strokes: "cú" + (choice.kind.map { " " + $0.title.lowercased() } ?? "")) }
        SessionHealthPart(app: model.app, session: model.sessionID) { onOpen(.health) }
        // Never several kinds together: a session with more serves would look worse by that alone.
        if model.items.contains(where: { $0.place != nil }), let kind = choice.kind ?? OutcomeQueue.ground.first(where: { kind in model.items.contains { $0.kind == kind } }) {
            StandingPart(kind: kind, squares: StandingSquares(model.items.filter { $0.kind == kind }), misses: ZoneMisses(kind, of: model.items),
                         doubt: bundle.standingDoubt, isReadOnly: model.isReadOnly)
        }
        if bundle.swingPlace != nil, !model.items.isEmpty { SwingPart(speeds: SwingSpeeds(model.rows, chosen: choice.kind)) { onOpen(.strokes(of: $0)) } }
        if !model.items.isEmpty { ComparisonsSection(comparisons: comparisons, onNameDrill: model.isReadOnly ? nil : onNameDrill) }
    }

    private func data(_ sources: DataSources) -> some View {
        DataPart(sources: sources, isFirst: story == nil && !sources.isComplete) {
            if model.isReadOnly { CopyNotice() } else { records }
        }
    }

    private var records: some View {
        CardFrame {
            Button { onOpen(.quality) } label: { DataQualityLabel(quality: DataQuality(bundle)) }.buttonStyle(.row)
            if !model.rejected.isEmpty {
                Button { onOpen(.rejected) } label: { RowLabel("Nhịp bị loại", symbol: "nosign", tint: Palette.signGrey, value: "\(model.rejected.count)") }
                    .buttonStyle(.row)
            }
        }
    }

    /// `nil` when nothing measured the heart rate.
    private func heartLine(_ items: [StrokeItem]) -> HeartLine? {
        HeartLine(bundle.manifest?.heart ?? [], startT: bundle.startT, seconds: bundle.playedSeconds, misses: items.filter { $0.outcome?.isMiss == true }.map(\.minute))
    }

    // MARK: Actions

    private func run(_ action: SessionAction) {
        switch action {
        case .recordGround: onRecord(.ground)
        case .recordMarked: onRecord(.marked)
        case .watchMissedForehands(let ids), .watchMisses(let ids): onOpen(.reel(ids))
        }
    }
}
