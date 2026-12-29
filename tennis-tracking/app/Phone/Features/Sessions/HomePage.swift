import SwiftUI
import TennisCore

/// How the last session went, what to do now, and below: whether it was unusual, the weeks, the earlier sessions.
@MainActor
struct HomePage: View {
    let model: SessionListModel
    /// Newest first, at least one.
    let sessions: [SessionCard]
    let states: [String: AnalysisState]
    let videoURL: (String) -> URL
    /// Of the newest session.
    let cloud: CloudMark?
    let menu: HomeMenu
    /// `nil` without a Watch.
    var live: LiveDoor?
    let onOpen: (SessionCard) -> Void
    let onDelete: (SessionCard) -> Void
    let onRequest: (AnalysisRequest) -> Void
    let onRecord: (SessionCard, OutcomeWalkView.Purpose) -> Void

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
                    HomeHeading(eyebrow: "Buổi gần nhất", title: day, cloud: cloud, menu: menu, onOpen: openNewest)
                    SessionRingHero(minutes: minutes)
                case .analysis(let story, let minutes):
                    HomeHeading(eyebrow: day, title: story.title, cloud: cloud, menu: menu, onOpen: openNewest)
                    AnalysisRing(story: story, minutes: minutes)
                case .plays(let plays):
                    HomeHeading(eyebrow: "Buổi gần nhất, không có Watch", title: day, cloud: cloud, menu: menu, onOpen: openNewest)
                    PlaysHero(timeline: plays)
                case .unknown:
                    HomeHeading(eyebrow: "Buổi gần nhất", title: day, cloud: cloud, menu: menu, onOpen: openNewest)
                    RingFrame { GoalRing(share: 0, reach: 0.15) } middle: { ProgressView().tint(Palette.onNight) }
                }
            }
            .padding(.top, Space.s)
        } compact: {
            HomeStrip(minutes: review?.minutes, title: day, detail: top.summary(forehandsIn: digest(newest)?.shareIn), menu: menu, onOpen: openNewest)
        } content: {
            // What happens now comes first; the offer alone waits below.
            if let live, live.isRecording { LiveRow(door: live).padding(.bottom, Space.l) }
            if case .analysis(let story, _) = top {
                AnalysisPage(story: story, toRecord: review?.forehandsToRecord ?? 0, onRequest: onRequest) { onRecord(newest, .forehands) }
                // Nothing to do in this session: maybe in an earlier one.
                if review?.forehandsToRecord == 0, !story.isStopped, let task = nextTask(among: Array(sessions.dropFirst())) { PagePart { row(task) } }
                history(isFirst: false)
            } else if case .plays = top {
                PagePart(isFirst: true) {
                    Button(action: openNewest) { Label("Xem đoạn có bóng", systemImage: "play.fill") }.buttonStyle(.primary)
                    if let task = nextTask(among: Array(sessions.dropFirst())) { row(task) }
                }
                history(isFirst: false)
            } else {
                let task = nextTask(among: sessions)
                let share = digest(newest)?.shareIn
                results(task, share)
                history(isFirst: task == nil && comparison == nil && share == nil)
            }
        }
        .tint(Palette.accent)
    }

    private func openNewest() { onOpen(newest) }
    private func digest(_ card: SessionCard) -> SessionDigest? { model.digests[card.id] }

    private var comparison: SessionComparison? { model.comparison.flatMap { $0.current?.sessionID == newest.id ? $0 : nil } }

    @ViewBuilder private func results(_ task: NextTask?, _ share: Double?) -> some View {
        if let task { PagePart(isFirst: true) { row(task) } }
        if let comparison {
            ComparisonPart(comparison: comparison, isFirst: task == nil)
        } else if let share {
            PagePart("Thuận tay vào sân", remark: "Đặt tên bài tập thì app so được với các buổi cùng bài.", isFirst: task == nil) {} trailing: {
                Text(Format.percent(share)).font(.title2.bold().monospacedDigit())
            }
        }
    }

    private func nextTask(among cards: [SessionCard]) -> NextTask? { NextTask(cards: cards, states: states, rows: model.rows) }

    private func row(_ task: NextTask) -> some View {
        TaskRow(title: task.title(isNewest: task.card.id == newest.id), share: task.share, remark: task.remark, button: task.button) { start(task) }
    }

    private func start(_ task: NextTask) {
        switch task {
        case .answer, .waitForWatch: onOpen(task.card)
        case .recordForehands: onRecord(task.card, .forehands)
        case .recordMarked: onRecord(task.card, .marked)
        }
    }

    @ViewBuilder private func history(isFirst: Bool) -> some View {
        let offer = live.flatMap { $0.isRecording ? nil : $0 }
        if let offer { PagePart(isFirst: isFirst) { LiveRow(door: offer) } }
        if let load = model.load { WeeklyLoadPart(load: load, isFirst: isFirst && offer == nil) }
        if sessions.count > 1 { earlier(isFirst: isFirst && offer == nil && model.load == nil) }
    }

    private func earlier(isFirst: Bool) -> some View {
        PagePart("Trước đó", isFirst: isFirst) {
            LazyVStack(spacing: 0) {
                ForEach(sessions.dropFirst()) { card in
                    Button { onOpen(card) } label: {
                        SessionRow(card: card, state: states[card.id], digest: digest(card), videoURL: card.hasVideo ? videoURL(card.id) : nil,
                                   showsTime: sameDay.contains(card.id))
                    }
                    .buttonStyle(.plain)
                    .contextMenu { Button("Xoá cả buổi", systemImage: "trash", role: .destructive) { onDelete(card) } }
                }
            }
        }
    }
}
