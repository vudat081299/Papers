import SwiftUI
import TennisCore
@testable import TennisTracking

extension Gallery {
    static let home: [GalleryPage] = [homePages, intro, settings].flatMap { $0 }

    private static let homePages: [GalleryPage] = [
        GalleryPage("home", seconds: 4) { data in SessionListView(path: .constant([])).environment(data.app) },
        GalleryPage("home-wide", isWide: true, seconds: 4) { data in SessionListView(path: .constant([])).environment(data.app) },
        GalleryPage("home-from-web", seconds: 4) { data in SessionListView(path: .constant([])).environment(try await data.elsewhere(data.app.sessions!)) },
        GalleryPage("home-film-only-from-web", seconds: 4) { data in
            let phone = GalleryData(app: try await data.playing(data.filmed, hits: [6, 7.2, 8.9, 24, 25.1], withoutWatch: true).app)
            return SessionListView(path: .constant([])).environment(try await phone.elsewhere(phone.app.sessions!))
        },
        GalleryPage("home-arriving") { _ in FirstDayPage(menu: menu, live: LiveDoor(isRecording: false) {}, isFetching: true) {}.mainBar(filmsItself: true) },
        GalleryPage("home-first-day") { _ in FirstDayPage(menu: menu) {}.mainBar(filmsItself: true) },
        GalleryPage("home-unscored") { data in ResultSheet(isOpen: true, review: await data.review(data.filmed)) },
        GalleryPage("home-scored") { data in ResultSheet(isOpen: false, review: await data.review(data.filmed)) },
        GalleryPage("home-parts") { data in PartsSheet(sessions: data.app.sessions!) },
        GalleryPage("home-rows") { data in RowsSheet(card: data.long, filmed: data.filmed, videoURL: data.app.repository.videoURL(data.filmed.id)) },
        analysing("home-waiting", .waitingForWatch(received: 3, total: 12), hasStrokes: false),
        analysing("home-finding", .running(.detect, 0.6), hasStrokes: false),
        analysing("home-locating", .running(.locate, 0.42), hasStrokes: true),
        analysing("home-paused", .paused, hasStrokes: true),
        analysing("home-asked", .needsWearer([95]), hasStrokes: true),
        analysing("home-blocked", .blocked(NextStep.message(for: .noClaps)), hasStrokes: true),
        analysing("home-failed", .failed("Phân tích bị dừng. " + ErrorText.advice(nil)), hasStrokes: false),
    ]

    fileprivate static let menu = HomeMenu(canExport: false, onSettings: {}, onAccount: {}, onExport: {})

    /// The top and the page of a session that is still worked on.
    private static func analysing(_ name: String, _ state: AnalysisState, hasStrokes: Bool) -> GalleryPage {
        GalleryPage(name) { data in
            let model = await data.review(data.filmed)
            let isMatched = hasStrokes && !(NextTask.Question(state) == .clocks)
            let session = AnalysisStory.Session(hasVideo: true, strokes: hasStrokes ? model.items.count : nil, isClockMatched: isMatched)
            let story = AnalysisStory(state, session: session, timeLeft: "Còn khoảng 4 phút")!
            HeroPage {
                VStack(spacing: Space.l) {
                    HomeHeading(eyebrow: data.filmed.title(showsTime: false), title: story.title, menu: menu) {}
                    AnalysisRing(story: story, minutes: hasStrokes ? model.minutes : nil)
                }
                .padding(.top, Space.s)
            } content: {
                AnalysisPage(story: story, toRecord: isMatched ? 118 : 0, onRequest: { _ in }, onRecord: {})
            }
            .mainBar()
        }
    }

    private static let intro: [GalleryPage] = IntroView.Page.allCases.map { page in
        GalleryPage("home-intro-\(page.rawValue + 1)") { data in IntroView(settings: data.app.settings, page: page) }
    } + [
        GalleryPage("home-intro-wide", isWide: true) { data in IntroView(settings: data.app.settings) },
        GalleryPage("home-camera-places") { _ in
            VStack(spacing: Space.l) {
                PhoneOnCourt(stand: .init(.net, .left, .wide)) { _ in }.frame(height: 190)
                PhoneOnCourt(stand: .init(spot: Point2(x: 3, y: Court.width + 2), lens: .ultraWide)) { _ in }.frame(height: 190)
                PhoneOnCourt(stand: .init(.corner, .left, .ultraWide)) { _ in }.frame(height: 190)
            }
            .padding(Space.page)
            .nightScreen()
        },
    ]

    private static let settings: [GalleryPage] = [
        GalleryPage("home-settings") { _ in SettingsView() },
        GalleryPage("home-settings-health") { data in HealthSettingsSheet(app: data.app) },
        GalleryPage("home-hands") { data in HandsView(model: await data.review(data.filmed)) },
        GalleryPage("home-hands-asked") { data in HandsSheet(model: await data.review(data.filmed)) },
        GalleryPage("home-drill") { data in DrillEditor(model: await data.review(data.filmed)) },
    ]
}

/// Every question about the declared hands.
private struct HandsSheet: View {
    let model: ReviewModel

    var body: some View {
        ScrollView {
            VStack(spacing: Space.l) {
                ForEach(checks, id: \.text) { HandQuestion(check: $0, onOpen: {}, onConfirm: {}) }
            }
            .padding(Space.l)
        }
        .screenBackground()
    }

    private var checks: [HandCheck] {
        guard let info = model.bundle?.info else { return [] }
        var other = info
        other.watchWrist = info.racketHand.other
        let corrected = model.items.map { item in
            var item = item
            (item.modelKind, item.kind, item.isCorrected) = (.forehand, .backhand, true)
            return item
        }
        return [
            HandCheck(info: info, work: work(.racketHandSwapped), items: []), HandCheck(info: other, work: work(.onRacketHand), items: []),
            HandCheck(info: info, work: work(.notOnRacketHand), items: []), HandCheck(info: info, work: work(.fine), items: corrected),
        ].compactMap { $0 }
    }

    private func work(_ hands: HandVerdict) -> SessionWork {
        var work = SessionWork()
        work.hands = hands
        return work
    }
}

/// The home page before and after the results are recorded: how it was, which strokes to watch, what to try.
private struct ResultSheet: View {
    let isOpen: Bool
    let review: ReviewModel

    var body: some View {
        let sessions = SessionSamples.season(isOpen: isOpen)
        let result = SessionResult(sessions[7], among: sessions)
        HeroPage {
            VStack(spacing: Space.l) {
                HomeHeading(eyebrow: "Thứ Bảy, 17 tháng 1 · Đấu tập", title: result.headline ?? "96 cú trong 48 phút", menu: Gallery.menu) {}
                SessionResultRows(result: result)
            }
            .padding(.top, Space.s)
        } content: {
            if let url = review.videoURL { ReviewPicksPart(picks: picks, videoURL: url, isFirst: true) { _ in } }
            if isOpen { PagePart("Chấm 84 cú", remark: "Vào thì để yên, hỏng mới bấm.") { Button("Chấm") {}.buttonStyle(.primary) } }
            let advice = SeasonAdvice(sessions, ways: [:])
            NextPracticePart(practice: advice.practice, needed: advice.lost.needed, isMain: !isOpen)
            if let minutes = review.minutes { MinuteRingPart(minutes: minutes) }
        }
        .tint(Palette.accent)
        .mainBar()
    }

    private var picks: [ReviewPicksPart.Pick] {
        let reasons: [ReviewReason] = isOpen ? [.marked, .marked] : [.lost, .pair, .marked]
        return zip(review.items, reasons).map { ReviewPicksPart.Pick(item: $0, reason: $1, second: review.videoTime(of: $0) ?? 0) }
    }
}

/// What stands under the top: each task, the usual range, the weeks.
private struct PartsSheet: View {
    let sessions: [SessionCard]

    var body: some View {
        HeroPage {
            HomeHeading(eyebrow: "Buổi gần nhất", title: "Thứ Hai, 12 tháng 1", sources: DataSources(hasWatch: false, hasVideo: false), menu: Gallery.menu) {}
        } content: {
            ForEach(tasks.indices, id: \.self) { index in
                let task = tasks[index]
                PagePart(isFirst: index == 0) {
                    TaskRow(title: task.title(isNewest: index == 1), share: task.share, remark: task.remark, button: task.button) {}
                }
            }
            ComparisonPart(comparison: SessionSamples.comparison(earlier: 10))
            ComparisonPart(comparison: SessionSamples.comparison(earlier: 4))
            WeeklyLoadPart(load: SessionSamples.weeks([[241, 126, 188, 214], [210, 215, 230], [280, 260], [205, 190, 215]]))
            WeeklyLoadPart(load: SessionSamples.weeks([[300, 300, 200], [200], [200], [200, 100]]))
            WeeklyLoadPart(load: SessionSamples.weeks([[], [180, 90], [], [120]]))
        }
        .tint(Palette.accent)
    }

    private var tasks: [NextTask] {
        let card = sessions[0]
        return [.recordGround(open: 21, of: 118, card), .recordMarked(open: 2, of: 3, card), .answer(.wearer(places: 3), card), .waitForWatch(received: 3, of: 12, card)]
    }
}

/// Earlier sessions with a film and without one, and one row for each thing a session can wait for.
private struct RowsSheet: View {
    let card: SessionCard
    let filmed: SessionCard
    let videoURL: URL
    /// Filmed without a Watch.
    private var alone: SessionCard {
        var card = filmed
        (card.isFilmOnly, card.hasMotion, card.strokeCount, card.playSeconds) = (true, false, nil, 74)
        return card
    }

    private var copy: SessionCard {
        var card = card
        card.isCopy = true
        return card
    }

    private let states: [AnalysisState] = [
        .waitingForWatch(received: 3, total: 12), .queued, .running(.locate, 0.42), .needsCalibration, .needsWearer([12]), .blocked(""), .paused, .failed(""),
    ]

    var body: some View {
        ScrollView {
            CardFrame {
                SessionRow(card: filmed, state: .done, digest: .init(open: 21, rate: nil), videoURL: videoURL, showsTime: true, cloud: .online)
                SessionRow(card: alone, state: .done, digest: nil, videoURL: videoURL, showsTime: false, cloud: .waiting)
                SessionRow(card: copy, state: nil, digest: nil, videoURL: nil, showsTime: false)
                SwipeRow(id: filmed.id, opened: .constant(filmed.id), title: "Xoá cả buổi", short: "Xoá", symbol: "trash", action: {}, onTap: {}) {
                    SessionRow(card: filmed, state: .done, digest: nil, videoURL: videoURL, showsTime: false)
                }
                ForEach(states.indices, id: \.self) { index in SessionRow(card: card, state: states[index], digest: nil, videoURL: nil, showsTime: false, cloud: .online) }
            }
            .padding(Space.page)
        }
        .screenBackground()
    }
}
