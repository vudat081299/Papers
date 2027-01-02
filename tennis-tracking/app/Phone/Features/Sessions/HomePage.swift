import SwiftUI
import TennisCore

/// Three questions in ten seconds: how the last session was, which strokes to watch, what to try next. Below: its minutes, the weeks, the earlier sessions.
@MainActor
struct HomePage: View {
    let model: SessionListModel
    /// Newest first, at least one.
    let sessions: [SessionCard]
    let states: [String: AnalysisState]
    let videoURL: (String) -> URL
    let cloud: (String) -> CloudMark?
    let menu: HomeMenu
    /// `nil` without a Watch.
    var live: LiveDoor?
    let onOpen: (SessionCard) -> Void
    let onDelete: (SessionCard) -> Void
    let onRequest: (AnalysisRequest) -> Void
    let onRecord: (SessionCard, OutcomeWalkView.Purpose) -> Void
    /// A stroke of the newest session, among these.
    let onWatch: (String, [String]) -> Void
    let onHealth: () -> Void
    /// The earlier session whose button to delete it shows.
    @State private var opened: String?

    private var newest: SessionCard { sessions[0] }
    /// `nil` until it is read; never the session that was the newest before.
    private var review: ReviewModel? { model.latest.flatMap { $0.sessionID == newest.id ? $0 : nil } }
    private var sameDay: Set<String> { SessionListModel.sameDay(sessions.map { ($0.id, $0.date) }) }

    var body: some View {
        let top = HomeSubject(story: review?.story, minutes: review?.minutes, isFilmOnly: review?.bundle?.isFilmOnly == true, plays: review?.plays)
        let day = newest.title(showsTime: sameDay.contains(newest.id))
        HeroPage {
            VStack(spacing: Space.l) {
                switch top {
                case .result(let minutes):
                    HomeHeading(eyebrow: [day, newest.info.drill].compactMap { $0 }.joined(separator: " · "), title: result?.headline ?? "\(minutes.strokes) \(minutes.caption)",
                                sources: newest.sources, cloud: cloud(newest.id), removal: removal, menu: menu, onOpen: openNewest)
                    if let result { SessionResultRows(result: result) } else { ProgressView().tint(Palette.onNight).frame(height: 160) }
                case .analysis(let story, let minutes):
                    HomeHeading(eyebrow: day, title: story.title, sources: newest.sources, cloud: cloud(newest.id), removal: removal, menu: menu, onOpen: openNewest)
                    AnalysisRing(story: story, minutes: minutes)
                case .plays(let plays):
                    HomeHeading(eyebrow: "Buổi gần nhất", title: day, sources: newest.sources, cloud: cloud(newest.id), removal: removal, menu: menu, onOpen: openNewest)
                    PlaysHero(timeline: plays)
                case .unknown:
                    HomeHeading(eyebrow: "Buổi gần nhất", title: day, sources: newest.sources, cloud: cloud(newest.id), removal: removal, menu: menu, onOpen: openNewest)
                    RingFrame { GoalRing(share: 0, reach: 0.15) } middle: { ProgressView().tint(Palette.onNight) }
                }
            }
            .padding(.top, Space.s)
        } compact: {
            HomeStrip(minutes: review?.minutes, title: day, detail: top.summary(result?.headline), menu: menu, onOpen: openNewest)
        } content: {
            // What happens now comes first; the offer alone waits below.
            if let live, live.isRecording { CardFrame { LiveRow(door: live) }.padding(.bottom, Space.l) }
            if case .analysis(let story, _) = top {
                AnalysisPage(story: story, toRecord: review?.groundToRecord ?? 0, howToRecord: howToRecord, onRequest: onRequest) { onRecord(newest, .ground) }
                // Nothing to do in this session: maybe in an earlier one.
                if review?.groundToRecord == 0, !story.isStopped, let task = nextTask(among: Array(sessions.dropFirst())) { PagePart { row(task) } }
                history(isFirst: false)
            } else if case .plays = top {
                PagePart(isFirst: true) {
                    Button(action: openNewest) {
                        if newest.hasVideo { Label("Xem đoạn có bóng", systemImage: "play.fill") } else { Label("Xem giờ từng đoạn", systemImage: "list.bullet") }
                    }
                    .buttonStyle(.primary)
                    if let task = nextTask(among: Array(sessions.dropFirst())) { row(task) }
                }
                history(isFirst: false)
            } else {
                let task = nextTask(among: sessions)
                result(task)
                // Nothing above it while the advice is being worked out: no line on top of the page then.
                history(isFirst: task == nil && model.advice == nil)
            }
        }
        .tint(Palette.accent)
    }

    private var removal: HomeHeading.Removal { .init(title: newest.removal, symbol: newest.removalSymbol) { onDelete(newest) } }
    private func openNewest() { onOpen(newest) }
    private func digest(_ card: SessionCard) -> SessionDigest? { model.digests[card.id] }

    private var result: SessionResult? { review == nil ? nil : model.result }

    /// A question to the player first, since the analysis waits for it; then the strokes to watch, the results to record, and what to try.
    @ViewBuilder private func result(_ task: NextTask?) -> some View {
        let picks = picks
        let isQuestion = if case .answer = task { true } else { false }
        if let task, isQuestion { PagePart(isFirst: true) { row(task) } }
        if let url = review?.videoURL, !picks.isEmpty {
            ReviewPicksPart(picks: picks, videoURL: url, isFirst: !isQuestion) { onWatch($0, picks.map(\.id)) }
        }
        if let task, !isQuestion {
            if case .recordGround(let open, _, let card) = task, card.id == newest.id {
                PagePart("Chấm \(open) cú", remark: howToRecord, isFirst: picks.isEmpty) { Button("Chấm") { start(task) }.buttonStyle(.primary) }
            } else {
                PagePart(isFirst: picks.isEmpty) { row(task) }
            }
        }
        if let advice = model.advice { NextPracticePart(practice: advice.practice, needed: advice.lost.needed, isFirst: task == nil && picks.isEmpty, isMain: task == nil) }
    }

    /// From the net the picture does not show where the ball came down, so every stroke needs its tap.
    private var howToRecord: String {
        let isUnseen = review.map { review in review.items.contains { $0.isGround && $0.outcome == nil && review.isLandingUnseen($0) } } ?? false
        return isUnseen ? OutcomeRules.everyTap : OutcomeRules.onlyMisses
    }

    private var picks: [ReviewPicksPart.Pick] {
        guard let review, let advice = model.advice else { return [] }
        return advice.review(newest.id).compactMap { pick in
            guard let item = review.item(pick.stroke), let second = review.videoTime(of: item) else { return nil }
            return .init(item: item, reason: pick.reason, second: second)
        }
    }

    private func nextTask(among cards: [SessionCard]) -> NextTask? { NextTask(cards: cards, states: states, rows: model.rows) }

    private func row(_ task: NextTask) -> some View {
        TaskRow(title: task.title(isNewest: task.card.id == newest.id), share: task.share, remark: task.remark, button: task.button) { start(task) }
    }

    private func start(_ task: NextTask) {
        switch task {
        case .answer, .waitForWatch: onOpen(task.card)
        case .recordGround: onRecord(task.card, .ground)
        case .recordMarked: onRecord(task.card, .marked)
        }
    }

    @ViewBuilder private func history(isFirst: Bool) -> some View {
        let offer = live.flatMap { $0.isRecording ? nil : $0 }
        if let minutes = review?.minutes { MinuteRingPart(minutes: minutes, isFirst: isFirst) }
        if let load = model.load { WeeklyLoadPart(load: load, isFirst: isFirst && review?.minutes == nil) }
        PagePart {
            CardFrame {
                if let offer { LiveRow(door: offer) }
                Button(action: onHealth) { RowLabel("Thể lực", symbol: "heart.fill", tint: Palette.signRed) }.buttonStyle(.row)
            }
        }
        if sessions.count > 1 { earlier }
    }

    private var earlier: some View {
        PagePart("Trước đó") {
            CardFrame {
                LazyVStack(spacing: 0) {
                    ForEach(sessions.dropFirst()) { card in
                        SwipeRow(id: card.id, opened: $opened, title: card.removal, short: card.shortRemoval, symbol: card.removalSymbol, action: { onDelete(card) }, onTap: { onOpen(card) }) {
                            SessionRow(card: card, state: states[card.id], digest: digest(card), videoURL: card.hasVideo ? videoURL(card.id) : nil,
                                       showsTime: sameDay.contains(card.id), cloud: cloud(card.id))
                        }
                    }
                }
            }
        }
    }
}
