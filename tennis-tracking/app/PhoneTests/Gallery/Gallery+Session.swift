import SwiftUI
import TennisCore
@testable import TennisTracking

extension Gallery {
    static let session: [GalleryPage] = sessionPages + sessionParts + questions

    private static let sessionPages: [GalleryPage] = [
        GalleryPage("session-short", seconds: 4) { data in behind { SessionDetailView(app: data.app, sessionID: data.filmed.id) { _ in } } },
        GalleryPage("session-long", seconds: 4) { data in behind { SessionDetailView(app: data.app, sessionID: data.long.id) { _ in } } },
        GalleryPage("session-wide", isWide: true, seconds: 4) { data in behind { SessionDetailView(app: data.app, sessionID: data.long.id) { _ in } } },
        GalleryPage("session-picked", seconds: 4) { data in
            let model = await data.review(data.filmed)
            behind { page(model, selected: model.items.first { $0.place != nil && $0.outcome?.isMiss == true }?.id).nightNavigation("Thứ Hai, 12 tháng 1") }
        },
        GalleryPage("session-unfinished", seconds: 4) { data in
            let model = try await data.unfinished(data.filmed)
            behind { page(model).nightNavigation("Thứ Hai, 12 tháng 1") }
        },
        GalleryPage("session-from-web", seconds: 4) { data in
            let app = try await data.elsewhere([data.filmed])
            behind { SessionDetailView(app: app, sessionID: data.filmed.id) { _ in } }
        },
        GalleryPage("session-clash", seconds: 4) { data in
            let model = try await data.clashing(data.filmed)
            behind { page(model).nightNavigation("Thứ Hai, 12 tháng 1") }
        },
        GalleryPage("session-crowded") { _ in CourtSheet(items: SessionSamples.strokes(200)) },
        GalleryPage("session-net") { _ in CourtSheet(items: SessionSamples.strokes(40, atNet: 8)) },
    ]

    private static let sessionParts: [GalleryPage] = [
        GalleryPage("session-parts") { _ in SessionPartsSheet(items: SessionSamples.strokes(200)) },
        GalleryPage("session-parts-few") { _ in SessionPartsSheet(items: SessionSamples.strokes(12)) },
        GalleryPage("session-analysis") { _ in AnalysisSheet() },
        GalleryPage("session-film-parts") { _ in FilmPartsSheet() },
        GalleryPage("session-quality") { data in
            let quality = DataQuality((await data.review(data.filmed)).bundle!)
            behind { DataQualityView(quality: quality) }
        },
        GalleryPage("session-quality-doubt") { data in
            let quality = DataQuality(doubtful((await data.review(data.filmed)).bundle!))
            behind { DataQualityView(quality: quality) }
        },
        GalleryPage("session-quality-no-heart") { data in
            let quality = DataQuality(heartless((await data.review(data.filmed)).bundle!))
            behind { DataQualityView(quality: quality) }
        },
        GalleryPage("session-heart") { _ in HeartSheet() },
        GalleryPage("session-rejected") { data in
            let model = await data.review(data.filmed)
            behind { RejectedView(model: model) }
        },
    ]

    private static let questions: [GalleryPage] = [
        GalleryPage("wearer", seconds: 3) { data in WearerPickView(pick: pick(await data.review(data.filmed)) { _ in [player] }) },
        GalleryPage("wearer-wide", isWide: true, seconds: 3) { data in WearerPickView(pick: pick(await data.review(data.filmed)) { _ in [player] }) },
        GalleryPage("wearer-searching", seconds: 3) { data in
            WearerPickView(pick: pick(await data.review(data.filmed)) { _ in
                try? await Task.sleep(for: .seconds(60))
                return []
            })
        },
    ]

    private static func page(_ model: ReviewModel, selected: String? = nil) -> some View {
        SessionPage(model: model, bundle: model.bundle!, selected: selected, onOpen: { _ in }, onRecord: { _ in }, onRequest: { _ in }, onHands: {}, onNameDrill: {})
    }

    /// Without Vision, which takes minutes on a simulator.
    private static func pick(_ model: ReviewModel, find: @escaping @Sendable (VideoStill) async -> [CGRect]) -> WearerPick {
        WearerPick(review: model, url: model.videoURL!, places: [model.videoStart + 10, model.videoStart + 40], find: find)
    }

    /// Where the player of the rendered video stands ten seconds in.
    private static let player = CGRect(x: 1350, y: 620, width: 180, height: 360)

    private static func doubtful(_ bundle: SessionBundle) -> SessionBundle {
        var bundle = bundle
        bundle.sync?.status = .unverified
        bundle.work.reducedDetail = true
        return bundle
    }

    /// Worn by somebody who lets no app read the heart rate.
    private static func heartless(_ bundle: SessionBundle) -> SessionBundle {
        var bundle = bundle
        bundle.manifest?.heart = nil
        bundle.manifest?.device?.channels.removeAll { $0.name == DeviceChannel.Name.heartRate.rawValue }
        return bundle
    }

    private static func behind<Content: View>(@ViewBuilder _ content: () -> Content) -> some View { NavigationStack { content() } }
}

/// The court alone, for numbers of strokes that the synthetic sessions do not have.
private struct CourtSheet: View {
    let items: [StrokeItem]
    @State private var choice: CourtChoice
    @State private var selected: String?

    init(items: [StrokeItem]) {
        self.items = items
        _choice = State(initialValue: CourtChoice(for: items))
        _selected = State(initialValue: items.last { $0.outcome == .in }?.id)
    }

    var body: some View {
        NavigationStack {
            HeroPage {
                VStack(spacing: Space.m) {
                    CourtStageView(map: CourtMap(items, showing: choice), selected: $selected, film: { _ in nil }) { _ in }
                    CourtFilterBar(choice: $choice, kinds: [.forehand, .backhand], hasResults: true)
                }
            } content: {
                OutcomeSummary(tally: OutcomeTally(choice.ofKind(items)), kind: choice.kind)
            }
            .nightNavigation("Dữ liệu dựng sẵn")
        }
    }
}

/// A session with a gap, one without a miss, and a miss that has no heart rate.
private struct HeartSheet: View {
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                ForEach([[4.0, 9, 9.4, 17, 31, 38], [], [12, 26]], id: \.self) { misses in
                    if let line = SessionSamples.heart(misses: misses) { HeartPart(line: line, strokes: "cú thuận tay") }
                }
            }
            .foregroundStyle(Palette.ink)
            .padding(Space.page)
        }
        .screenBackground()
    }
}

private struct SessionPartsSheet: View {
    let items: [StrokeItem]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                OutcomeSummary(tally: OutcomeTally(items), kind: .forehand) { _ in }
                KindCounts(items: items) { _ in }
                StandingPart(kind: .forehand, squares: StandingSquares(items), misses: ZoneMisses(.forehand, of: items))
                StandingPart(kind: .backhand, squares: nil, misses: nil)
                SwingPart(speeds: SwingSpeeds(rows, chosen: .forehand)) { _ in }
                ComparisonsSection(comparisons: []) {}
            }
            .foregroundStyle(Palette.ink)
            .padding(Space.page)
        }
        .screenBackground()
    }

    private var rows: [ShotRow] {
        items.map { ShotRow(eventID: $0.id, sessionID: "s", kind: $0.kind, swingDPS: $0.peakDPS ?? 0, runMPS: nil, depthM: nil, minute: $0.minute, outcome: $0.outcome) }
    }
}

/// A film in several parts: while they are joined, when the phone is too full for it, when there is room again, and after the phone was moved.
private struct FilmPartsSheet: View {
    private let stories: [AnalysisStory] = [
        Self.story(.running(.join, 0.3)) { _ in },
        Self.story(.done) {
            $0.apart = JoinRefusal(reason: .noRoom, bytes: 14_000_000_000)
            $0.missingBytes = 6_200_000_000
        },
        Self.story(.done) { $0.apart = JoinRefusal(reason: .noRoom, bytes: 14_000_000_000) },
        Self.story(.done) {
            $0.filmParts = 1
            $0.unmarkedAt = 1_860
        },
    ].compactMap { $0 }

    private static func story(_ state: AnalysisState, _ change: (inout AnalysisStory.Session) -> Void) -> AnalysisStory? {
        var session = AnalysisStory.Session(hasVideo: true, strokes: 214, isClockMatched: true, filmParts: 3)
        change(&session)
        return AnalysisStory(state, session: session)
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Space.l) {
                ForEach(stories.indices, id: \.self) { index in AnalysisPart(story: stories[index], isMain: false) { _ in } }
            }
            .foregroundStyle(Palette.ink)
            .padding(Space.page)
        }
        .screenBackground()
    }
}

/// The analysis as a part of a page that already shows strokes.
private struct AnalysisSheet: View {
    private let states: [AnalysisState] = [
        .running(.locate, 0.42), .paused, .needsCalibration, .needsWearer([95]), .noVideo, .blocked(NextStep.message(for: .noClaps)), .failed("Phân tích bị dừng."),
    ]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Space.l) {
                ForEach(states.indices, id: \.self) { index in
                    let session = AnalysisStory.Session(hasVideo: true, strokes: 214, isClockMatched: true)
                    if let story = AnalysisStory(states[index], session: session, timeLeft: "Còn khoảng 4 phút") {
                        AnalysisPart(story: story, isMain: index == 1) { _ in }
                    }
                }
                if let empty = AnalysisStory(.noVideo, session: .init(isFilmOnly: true)) { AnalysisPart(story: empty, isMain: false) { _ in } }
            }
            .foregroundStyle(Palette.ink)
            .padding(Space.page)
        }
        .screenBackground()
    }
}
