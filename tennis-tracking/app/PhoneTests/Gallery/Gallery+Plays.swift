import SwiftUI
import TennisCore
@testable import TennisTracking

/// The parts with a ball in play, on a session with a Watch and on one without.
extension Gallery {
    static let plays: [GalleryPage] = [
        GalleryPage("plays-strips") { _ in StripSheet(timelines: [SessionSamples.timeline(), SessionSamples.timeline(isShort: true)]) },
        GalleryPage("plays-in-session") { data in
            let model = try await data.playing(data.filmed, hits: hits)
            behind { ScrollView { if let plays = model.plays { PlaysPart(model: model, timeline: plays) { _ in }.padding(Space.page) } }.screenBackground() }
        },
        GalleryPage("plays-film-only") { data in try await filmOnly(data, hits: hits) },
        GalleryPage("plays-film-only-silent") { data in try await filmOnly(data, hits: []) },
        GalleryPage("plays-film-only-from-web") { data in try await filmOnly(data, hits: hits, isCopy: true) },
        GalleryPage("plays-film-only-silent-from-web") { data in try await filmOnly(data, hits: [], isCopy: true) },
        GalleryPage("plays-view", seconds: 4) { data in try await player(data) },
        GalleryPage("plays-view-wide", isWide: true, seconds: 4) { data in try await player(data) },
        // As the sheet it is, over what it came from.
        GalleryPage("plays-export") { data in
            let url = data.app.repository.videoURL(data.filmed.id)
            StripSheet(timelines: [SessionSamples.timeline()]).sheet(isPresented: .constant(true)) { PlayExportView(export: .all(of: SessionSamples.timeline()), url: url) }
        },
        GalleryPage("plays-export-one") { data in
            let (timeline, url) = (SessionSamples.timeline(), data.app.repository.videoURL(data.filmed.id))
            StripSheet(timelines: [timeline]).sheet(isPresented: .constant(true)) { PlayExportView(export: .one(timeline.plays[11], of: timeline), url: url) }
        },
        work("plays-export-running", .running(0.42)),
        work("plays-export-done", .done(0)),
        work("plays-remove-failed", .failed(RestRemover.problem(FilmCopy.Failure.timesDoNotFit)), title: "Chỉ giữ đoạn có bóng", bar: "Bỏ đoạn nghỉ"),
    ]

    /// Seconds into the film.
    private static let hits = [6.0, 7.2, 8.9, 24, 25.1, 26.4, 28, 44]

    private static func filmOnly(_ data: GalleryData, hits: [Double], isCopy: Bool = false) async throws -> some View {
        var model = try await data.playing(data.filmed, hits: hits, withoutWatch: true)
        if isCopy {
            model = ReviewModel(app: try await GalleryData(app: model.app).elsewhere(model.app.sessions!), sessionID: model.sessionID)
            await model.load()
        }
        return behind { FilmOnlyPage(model: model, timeline: model.plays, onOpen: { _ in }, onRequest: { _ in }).nightNavigation("Thứ Hai, 12 tháng 1") }
    }

    @ViewBuilder private static func player(_ data: GalleryData) async throws -> some View {
        let model = try await data.playing(data.filmed, hits: hits)
        behind { if let plays = model.plays { PlaysView(model: model, timeline: plays, start: 2) } }
    }

    private static func work(_ name: String, _ phase: LongWork<Int>.Phase, title: String = "52 đoạn có bóng", bar: String = "Xuất video") -> GalleryPage {
        GalleryPage(name) { _ in
            behind {
                FilmWorkPage(title: title, detail: "Dài 50 phút", phase: phase, doneTitle: "Video đã sẵn sàng", onStart: {}) {
                    PlayStrip(timeline: SessionSamples.timeline())
                } options: {
                    EmptyView()
                } done: {
                    Button("Gửi hoặc lưu video") {}.buttonStyle(.primary)
                }
                .nightNavigation(bar)
            }
        }
    }

    private static func behind<Content: View>(@ViewBuilder _ content: () -> Content) -> some View { NavigationStack { content() } }
}

extension GalleryData {
    /// A copy of the session with these sounds of a ball; `withoutWatch`: as if only the iPhone had been there.
    func playing(_ card: SessionCard, hits: [Double], withoutWatch: Bool = false) async throws -> ReviewModel {
        let app = try copy(card)
        let repository = app.repository
        if withoutWatch {
            for name in ["motion", SessionStore.File.sync, SessionStore.File.strokes, SessionStore.File.positions, SessionStore.File.curves] {
                try? FileManager.default.removeItem(at: repository.folder(card.id).appendingPathComponent(name))
            }
        }
        var bundle = try await repository.bundle(card.id)
        let (first, last) = (bundle.frames.first ?? 0, bundle.frames.last ?? 0)
        let device = DeviceInfo.iPhone(id: "gallery", model: nil, os: nil, videoHeight: 1080, frameRate: 60, audioRate: 48_000)
        let film = FilmRecord(device: device, keeps: .all, fromT: first, toT: last, withoutWatch: withoutWatch ? true : nil)
        try await repository.write(film, SessionStore.File.film, session: card.id)
        bundle.film = film
        if let plays = PlaySearch.file(hits: hits.map { first + $0 }, in: bundle) { try await repository.write(plays, SessionStore.File.plays, session: card.id) }
        await app.reload()
        let model = ReviewModel(app: app, sessionID: card.id)
        await model.load()
        return model
    }
}

/// An hour and a half, once with the rests and once without them.
private struct StripSheet: View {
    let timelines: [PlayTimeline]

    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                PlaysHero(timeline: timelines.first).padding(.vertical, Space.xl).frame(maxWidth: .infinity).background { NightGround() }.foregroundStyle(Palette.onNight)
                VStack(alignment: .leading, spacing: Space.xl) {
                    ForEach(timelines.indices, id: \.self) { index in
                        Text(timelines[index].headline).font(.headline)
                        PlayStrip(timeline: timelines[index], current: index == 0 ? nil : 6, playhead: index == 0 ? nil : 1_900)
                        CardFrame { ForEach(timelines[index].plays.prefix(3)) { PlayRow(play: $0, timeline: timelines[index]).groupRow(after: PlayRow.lead) } }
                    }
                }
                .padding(Space.page)
            }
        }
        .screenBackground()
    }
}
