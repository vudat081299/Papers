import SwiftUI
import TennisCore
@testable import TennisTracking

extension Gallery {
    static let home: [GalleryPage] = [sessions, summary, intro, settings].flatMap { $0 }

    private static let sessions: [GalleryPage] = [
        GalleryPage("home-sessions", seconds: 4) { data in SessionListView(path: .constant([])) {}.environment(data.app) },
        GalleryPage("home-sessions-none") { _ in NoSessions {}.screenBackground() },
        GalleryPage("home-sessions-states") { data in StatesSheet(card: data.long) },
    ]

    private static let summary: [GalleryPage] = [
        GalleryPage("home-session-short", seconds: 4) { data in screen { SessionDetailView(app: data.app, sessionID: data.filmed.id) { _ in } } },
        GalleryPage("home-session-long", seconds: 4) { data in screen { SessionDetailView(app: data.app, sessionID: data.long.id) { _ in } } },
        GalleryPage("home-session-film-deleted", seconds: 4) { data in
            let app = try await data.withoutFilm(data.filmed)
            screen { SessionDetailView(app: app, sessionID: data.filmed.id) { _ in } }
        },
        GalleryPage("home-court-marks") { data in
            let model = await data.review(data.filmed)
            cards { CourtMapView(model: model) }
        },
        GalleryPage("home-court-squares") { data in
            let model = await data.review(data.long)
            cards { CourtMapView(model: model) }
        },
        GalleryPage("home-results") { data in
            let (short, long) = (await data.review(data.filmed), await data.review(data.long))
            cards { OutcomeCard(model: short); OutcomeCard(model: long) }
        },
        GalleryPage("home-swing") { data in
            let (short, long) = (await data.review(data.filmed), await data.review(data.long))
            cards { SwingCard(model: long); SwingCard(model: short); StrokeCountCard(model: long) }
        },
        GalleryPage("home-comparison-short", seconds: 4) { data in
            let model = await data.review(data.filmed)
            cards { ComparisonCard(model: model) {} }
        },
        GalleryPage("home-comparison-long", seconds: 4) { data in
            let model = await data.review(data.long)
            cards { ComparisonCard(model: model) {} }
        },
        GalleryPage("home-quality") { data in
            let quality = DataQuality((await data.review(data.filmed)).bundle!)
            screen { DataQualityView(quality: quality) }
        },
        GalleryPage("home-quality-doubt") { data in
            let quality = DataQuality(doubtful((await data.review(data.filmed)).bundle!))
            screen { DataQualityView(quality: quality) }
        },
        GalleryPage("home-court-net") { data in
            let model = await data.review(data.filmed)
            cards { CardFrame("Có cú gần lưới") { FigurePart { StrokeCourt(map: CourtMap(atNet(model.items))) } } }
        },
        GalleryPage("home-rows") { data in
            let bundle = (await data.review(data.filmed)).bundle!
            cards {
                RecordPrompt(forehands: 7, marked: 2) { _ in }
                RecordPrompt(forehands: 0, marked: 2) { _ in }
                RecordPrompt(forehands: 7, marked: 0, isMain: false) { _ in }
                DataQualityRow(quality: DataQuality(bundle))
                DataQualityRow(quality: DataQuality(doubtful(bundle)))
            }
        },
    ]

    private static let intro: [GalleryPage] = IntroView.Page.allCases.map { page in
        GalleryPage("home-intro-\(page.rawValue + 1)") { data in IntroView(settings: data.app.settings, page: page) }
    }

    private static let settings: [GalleryPage] = [
        GalleryPage("home-settings") { _ in SettingsView() },
        GalleryPage("home-hands") { data in HandsView(model: await data.review(data.filmed)) },
        GalleryPage("home-hands-asked") { data in HandsSheet(model: await data.review(data.filmed)) },
        GalleryPage("home-drill") { data in DrillEditor(model: await data.review(data.filmed)) },
    ]

    private static func doubtful(_ bundle: SessionBundle) -> SessionBundle {
        var bundle = bundle
        bundle.sync?.status = .unverified
        bundle.work.reducedDetail = true
        return bundle
    }

    /// The same strokes with every volley played near the net.
    private static func atNet(_ items: [StrokeItem]) -> [StrokeItem] {
        items.map { item in
            var item = item
            if item.kind == .forehandVolley || item.kind == .backhandVolley { item.place?.x += 9 }
            return item
        }
    }

    private static func screen<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
        NavigationStack { content() }
    }

    private static func cards<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
        let content = content()
        return NavigationStack {
            ScrollView { VStack(spacing: Space.l) { content }.padding(Space.l) }.screenBackground()
        }
    }
}

/// One row for each thing a session can wait for.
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

private struct StatesSheet: View {
    let card: SessionCard
    private let states: [AnalysisState] = [
        .waitingForWatch(received: 3, total: 12), .queued, .running(.locate, 0.42), .needsCalibration, .needsWearer([12]), .blocked(""), .paused, .failed(""),
    ]

    var body: some View {
        ScrollView {
            VStack(spacing: Space.s) {
                ForEach(states.indices, id: \.self) { index in
                    SessionRow(card: card, state: states[index], tally: index % 2 == 0 ? [.forehand: 24, .backhand: 18, .overhead: 9] : nil, showsTime: index == 0)
                }
            }
            .padding(Space.l)
        }
        .screenBackground()
    }
}
