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
        GalleryPage("plays-view", seconds: 4) { data in try await player(data) },
        GalleryPage("plays-view-wide", isWide: true, seconds: 4) { data in try await player(data) },
        GalleryPage("plays-export") { data in
            PlayExportView(export: .all(of: SessionSamples.timeline()), url: data.app.repository.videoURL(data.filmed.id))
        },
        work("plays-export-running", .running(0.42)),
        work("plays-export-done", .done(0)),
        work("plays-remove-failed", .failed(RestRemover.message(RestRemover.Failure.timesDoNotFit))),
    ]

    /// Seconds into the film.
    private static let hits = [6.0, 7.2, 8.9, 24, 25.1, 26.4, 28, 44]

    private static func filmOnly(_ data: GalleryData, hits: [Double]) async throws -> some View {
        let model = try await data.playing(data.filmed, hits: hits, withoutWatch: true)
        return behind { FilmOnlyPage(model: model, timeline: model.plays, onOpen: { _ in }, onRequest: { _ in }).nightNavigation("Thứ Hai, 12 tháng 1") }
    }

    @ViewBuilder private static func player(_ data: GalleryData) async throws -> some View {
        let model = try await data.playing(data.filmed, hits: hits)
        behind { if let plays = model.plays { PlaysView(model: model, timeline: plays, start: 2) } }
    }

    private static func work(_ name: String, _ phase: LongWork<Int>.Phase) -> GalleryPage {
        GalleryPage(name) { _ in
            behind {
                FilmWorkPage(title: "42 đoạn có bóng", detail: "Dài 38 phút", phase: phase, doneTitle: "Video đã sẵn sàng", onStart: {}) {
                    EmptyView()
                } done: {
                    Button("Gửi hoặc lưu video") {}.buttonStyle(.primary)
                }
                .nightNavigation("Xuất video")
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
                        ForEach(timelines[index].plays.prefix(3)) { PlayRow(play: $0, timeline: timelines[index]) }
                    }
                }
                .padding(Space.page)
            }
        }
        .screenBackground()
    }
}
