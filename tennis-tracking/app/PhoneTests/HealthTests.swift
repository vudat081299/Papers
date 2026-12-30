import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// The page Thể lực: what it says, and which sessions it is about.
final class HealthTests: XCTestCase {
    private func heart(_ bpm: Int...) -> [HeartReading] { bpm.enumerated().map { HeartReading(t: Double($0.offset) * 10, bpm: $0.element) } }

    private func session(played: Double? = nil, kcal: Int? = nil, heart: [HeartReading] = [], watch: Int? = nil, walks: Bool = false, hrMax: Int? = nil) -> SessionHealth {
        let track = WebTrack(stepS: 0.5, fromS: 0, x: [0, 3, nil, 1], y: [0, 4, nil, 1])
        return SessionHealth(playedS: played, energyKcal: kcal, heart: heart, distanceWatchM: watch, track: walks ? track : nil, hrMax: hrMax)
    }

    func testOneSession() {
        let one = session(played: 4320, kcal: 1240, heart: heart(100, 141, 170), watch: 1849, walks: true, hrMax: 200)
        let report = HealthReport([one], span: .session, day: "Thứ Hai", hrMax: 200)
        XCTAssertEqual(report.title, "Thứ Hai")
        XCTAssertEqual(report.played, .init(value: "1 giờ 12 phút"))
        XCTAssertEqual(report.energy, .init(value: "1.240 kcal"))
        XCTAssertEqual([report.meanHeart, report.highestHeart], ["137", "170"])
        XCTAssertNil(report.heartNote)
        XCTAssertEqual(report.watchDistance, .init(value: "1,8 km"))
        XCTAssertEqual(report.filmDistance, .init(value: "5 m", note: "Thấy bạn trong 1 giây."))
        XCTAssertFalse(report.needsHeartMax)
        XCTAssertEqual(report.zones.map(\.seconds), [0, 10, 0, 10, 0, 0])
        XCTAssertEqual(report.zones.map(\.from), [nil, 100, 120, 140, 160, 180])
        // The lowest rate said to be in a zone is in it, and one less is not.
        for highest in 120...230 {
            for zone in HealthReport([one], span: .session, day: "", hrMax: highest).zones {
                guard let from = zone.from else { continue }
                XCTAssertEqual([SessionHealth.zone(from - 1, max: highest), SessionHealth.zone(from, max: highest)], [zone.id - 1, zone.id])
            }
        }
    }

    func testDistances() {
        XCTAssertEqual([0, 412.4, 999.4, 999.6, 1849, 12_000].map(HealthReport.distance), ["0 m", "412 m", "999 m", "1,0 km", "1,8 km", "12,0 km"])
    }

    func testAMissingNumberIsADashWithItsReason() {
        let report = HealthReport([session()], span: .session, day: "", hrMax: 190)
        for line in [report.played, report.energy, report.watchDistance, report.filmDistance] {
            XCTAssertEqual(line.value, "–")
            XCTAssertNotNil(line.note)
        }
        XCTAssertEqual([report.meanHeart, report.highestHeart, report.heartNote], ["–", "–", "Không có số từ Watch."])
        XCTAssertTrue(report.zones.isEmpty)
        XCTAssertFalse(report.needsHeartMax, "there is no heart rate to divide")
        XCTAssertNotNil(HealthReport([], span: .session, day: "", hrMax: nil).played.note, "a damaged session")
    }

    func testWithoutAHeartMaxOnlyTheZonesAreMissing() {
        let report = HealthReport([session(heart: heart(100, 140))], span: .session, day: "", hrMax: nil)
        XCTAssertTrue(report.needsHeartMax)
        XCTAssertTrue(report.zones.isEmpty)
        XCTAssertEqual(report.meanHeart, "120")
    }

    func testSeveralSessionsSayHowManyHadTheNumber() {
        let report = HealthReport([session(played: 3600, kcal: 0), session(played: 1800, watch: 400), session(played: 60, watch: 500)], span: .week, day: "", hrMax: nil)
        XCTAssertEqual(report.title, "7 ngày qua, 3 buổi")
        XCTAssertEqual(report.played, .init(value: "1 giờ 31 phút"))
        XCTAssertEqual(report.energy, .init(value: "0 kcal", note: "Từ 1 trong 3 buổi."))
        XCTAssertEqual(report.watchDistance, .init(value: "900 m", note: "Từ 2 trong 3 buổi."))
        XCTAssertEqual(report.filmDistance, .init(note: "Không buổi nào có số này."))
        XCTAssertEqual(HealthReport([], span: .month, day: "", hrMax: nil).title, "30 ngày qua, chưa có buổi nào")
    }

    func testOnlyANumberThatCanBeTrueIsKept() {
        var form = HeartMaxForm(birthYear: nil, own: nil, year: 2026)
        XCTAssertNil(form.highest)
        form.birthYear = "19"
        XCTAssertNil(form.problem, "still typing")
        XCTAssertNil(form.knownBirthYear)
        form.birthYear = "1990"
        XCTAssertEqual(form.highest, 184)
        form.own = "18"
        XCTAssertEqual(form.highest, 184)
        form.own = "181"
        XCTAssertEqual(form.highest, 181)
        form.own = "300"
        XCTAssertNil(form.knownOwn)
        XCTAssertNotNil(form.problem)
        XCTAssertEqual(form.highest, 184)
        XCTAssertNotNil(HeartMaxForm(birthYear: 1090, own: nil, year: 2026).problem)
    }

    @MainActor func testTheSettingsRememberBoth() throws {
        let name = "health-\(UUID().uuidString)"
        let store = try XCTUnwrap(UserDefaults(suiteName: name))
        defer { store.removePersistentDomain(forName: name) }
        let settings = AppSettings(store: store)
        XCTAssertNil(settings.heartMax)
        settings.birthYear = AppSettings.thisYear - 40
        XCTAssertEqual(settings.heartMax, 180)
        settings.ownHeartMax = 192
        XCTAssertEqual(AppSettings(store: store).heartMax, 192)
        (settings.birthYear, settings.ownHeartMax) = (nil, nil)
        XCTAssertNil(AppSettings(store: store).heartMax)
    }

    /// Counted from files; counted again when one of them or the highest heart rate changes.
    @MainActor func testThePageCountsBackFromNow() async throws {
        let repository = SessionRepository(sessions: SessionFixture.temporary(), work: SessionFixture.temporary())
        let app = AppModel(repository: repository, support: SessionFixture.temporary())
        let now = try XCTUnwrap(Timestamp.date("2026-02-20T08:00:00Z"))
        for (id, day) in [("today", "2026-02-20T07:00:00Z"), ("week", "2026-02-13T08:00:01Z"), ("month", "2026-02-01T08:00:00Z"), ("old", "2026-01-01T08:00:00Z")] {
            var info = SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right)
            info.startedAt = day
            try await repository.create(info)
            let manifest = MotionManifest(sessionID: id, sampleRate: 100, sampleCount: 0, firstT: 0, lastT: 600, gaps: [], marks: [], chunks: [],
                                          heart: heart(100, 150), energyKcal: 50, distanceM: 100)
            try await repository.write(manifest, SessionStore.File.manifest, session: id)
        }
        await app.reload()
        app.settings.ownHeartMax = nil
        app.settings.birthYear = nil
        let model = HealthModel(session: nil)
        XCTAssertEqual(model.report.played.value, "–")
        await model.load(app, now: now)
        XCTAssertEqual(model.report.energy.value, "50 kcal")
        XCTAssertTrue(model.report.needsHeartMax)
        model.span = .week
        XCTAssertEqual([model.report.title, model.report.energy.value], ["7 ngày qua, 2 buổi", "100 kcal"])
        model.span = .month
        XCTAssertEqual([model.report.title, model.report.watchDistance.value, model.report.played.value], ["30 ngày qua, 3 buổi", "300 m", "30 phút"])

        app.settings.ownHeartMax = 200
        await model.load(app, now: now)
        XCTAssertEqual(model.report.zones.map(\.seconds), [0, 30, 0, 0, 0, 0])
        app.settings.ownHeartMax = nil

        let old = HealthModel(session: "old")
        await old.load(app, now: now)
        XCTAssertEqual(old.report.title, Format.day(try XCTUnwrap(Timestamp.date("2026-01-01T08:00:00Z"))))
    }
}
