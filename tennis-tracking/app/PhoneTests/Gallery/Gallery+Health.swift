import SwiftUI
import TennisCore
@testable import TennisTracking

extension Gallery {
    static let health: [GalleryPage] = [
        GalleryPage("health", seconds: 4) { data in NavigationStack { HealthView(app: data.app) } },
        page("full", .session, [HealthSamples.session(1)], hrMax: 184),
        page("month", .month, (0..<9).map { HealthSamples.session(Double($0), isOld: $0 % 4 == 3) }, hrMax: 184),
        page("no-heart-max", .session, [HealthSamples.session(1)], hrMax: nil),
        page("missing", .session, [HealthSamples.nothing], hrMax: 184),
        page("empty-week", .week, [], hrMax: 184),
        GalleryPage("health-heart-max") { _ in
            ScrollView {
                VStack(spacing: Space.l) {
                    HeartMaxCard(settings: player(birthYear: nil, own: nil))
                    HeartMaxCard(settings: player(birthYear: 1990, own: nil))
                    HeartMaxCard(settings: player(birthYear: 1990, own: 191))
                }
                .padding(Space.l)
            }
            .screenBackground()
        },
        GalleryPage("health-body", seconds: 2) { _ in
            let settings = player(birthYear: 1990, own: nil)
            settings.body.type([.birthYear: 1990, .height: 170, .weight: 70])
            let sync = BodySync(settings: settings, source: BodySource(read: { [.birthYear: 1990, .sex: 2, .height: 172, .weight: 68] }))
            await sync.refresh(asks: false)
            let empty = player(birthYear: nil, own: nil)
            return ScrollView {
                VStack(spacing: Space.l) {
                    BodyCard(settings: settings, sync: sync)
                    BodyCard(settings: empty, sync: BodySync(settings: empty, source: BodySource()))
                }
                .padding(Space.l)
            }
            .screenBackground()
        },
        GalleryPage("health-in-session", seconds: 3) { data in
            HeroPage {
                HeroTitle("Trang của một buổi", "Phần thể lực").padding(.horizontal, Space.page)
            } content: {
                SessionHealthPart(app: data.app, session: data.long.id) {}
            }
        },
    ]

    private static func page(_ name: String, _ span: HealthSpan, _ sessions: [SessionHealth], hrMax: Int?) -> GalleryPage {
        GalleryPage("health-\(name)") { _ in
            let report = HealthReport(sessions, span: span, day: "Thứ Hai, 12 tháng 1", hrMax: hrMax)
            NavigationStack { HealthPage(report: report, span: .constant(span)) {}.screenBackground().nightNavigation("Thể lực") }
        }
    }

    /// In a store of their own, so that the pages of the app keep theirs.
    private static func player(birthYear: Int?, own: Int?) -> AppSettings {
        let settings = AppSettings(store: UserDefaults(suiteName: "gallery-\(UUID().uuidString)") ?? .standard)
        settings.body.type(birthYear.map { [.birthYear: $0] } ?? [:])
        settings.ownHeartMax = own
        return settings
    }
}

/// Made-up sessions of about an hour.
private enum HealthSamples {
    static let nothing = SessionHealth(playedS: nil, energyKcal: nil, heart: [], distanceWatchM: nil, track: nil, hrMax: 184)

    /// `isOld`: from before the app read more than the strokes.
    static func session(_ day: Double, isOld: Bool = false) -> SessionHealth {
        let length: Double = 3600 + 400 * sin(day)
        guard !isOld else { return SessionHealth(playedS: length, energyKcal: nil, heart: [], distanceWatchM: nil, track: nil, hrMax: 184) }
        let heart = stride(from: 0.0, to: length, by: 5).map { (second: Double) -> HeartReading in
            let wave: Double = 126 + second / 200 + 34 * sin(second / 95 + day)
            return HeartReading(t: second, bpm: Int(wave))
        }
        let steps = (0..<Int(length)).map { Double($0) }
        let track = WebTrack(stepS: 0.5, fromS: 0, x: steps.map { 0.4 * sin($0 / 3) }, y: steps.map { 5 + 1.6 * sin($0 / 5) })
        return SessionHealth(playedS: length, energyKcal: 520 + Int(60 * sin(day)), heart: heart, distanceWatchM: 2400 + Int(300 * sin(day)), track: track, hrMax: 184)
    }
}
