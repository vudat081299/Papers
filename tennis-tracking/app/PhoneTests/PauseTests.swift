import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// A break of the player, and going on with a session that was stopped.
final class PauseTests: XCTestCase {
    private let device = DeviceInfo.iPhone(id: "x", model: nil, os: nil, videoHeight: 1080, frameRate: 60, audioRate: nil)

    private func film(_ from: Double, _ to: Double, pausedS: Double? = nil) -> FilmRecord {
        FilmRecord(device: device, keeps: .all, fromT: from, toT: to, pausedS: pausedS)
    }

    // MARK: How long was filmed

    func testBreaksDoNotCountAsFilmed() {
        var hold = FilmingHold(film(100, 100))
        XCTAssertEqual(hold.filmed(at: 160), 60)
        hold.pause(at: 160)
        // The button twice, or the clock going on, changes nothing.
        hold.pause(at: 170)
        XCTAssertEqual(hold.filmed(at: 500), 60)
        XCTAssertEqual(hold.end(at: 500).toT, 160, "a break at the end does not belong to the film")
        XCTAssertEqual(hold.end(at: 500).pausedS, 0)
        hold.resume(at: 200)
        hold.resume(at: 210)
        XCTAssertEqual(hold.filmed(at: 230), 90)
        hold.pause(at: 230)
        hold.resume(at: 330)
        XCTAssertEqual(hold.end(at: 340).toT, 340)
        XCTAssertEqual(hold.end(at: 340).pausedS, 140)
        XCTAssertEqual(hold.filmed(at: 340), 100)
    }

    func testTheTimeBetweenAStopAndGoingOnIsABreakToo() async throws {
        let fixture = try SessionFixture()
        let (repository, id) = (fixture.repository, fixture.id)
        try await fixture.send()
        let first = try await repository.openFilm(film(100, 100), session: id)
        XCTAssertNil(first.pausedS)
        try await repository.extendFilm(id, to: 200, pausedS: 30)
        let again = try await repository.openFilm(film(260, 260), session: id)
        XCTAssertEqual(again.fromT, 100)
        XCTAssertEqual(again.pausedS, 90)
        XCTAssertEqual(FilmingHold(again).filmed(at: 270), 80)
        // The app was closed at once: the last note stays.
        let written = try await repository.filmRecord(id)
        XCTAssertEqual(written, again)
    }

    // MARK: Who may start the camera

    func testOnlyThePlayerEndsAPauseOfThePlayer() {
        XCTAssertFalse(CameraPause.player.endsByItself)
        for reason in [CameraPause.call, .otherApp, .background, .heat, .unknown] {
            XCTAssertTrue(reason.endsByItself)
            XCTAssertEqual(CameraPause.reason(now: .player, new: reason), .player, "\(reason) came during the break and must not end it")
            XCTAssertEqual(CameraPause.reason(now: reason, new: .player), .player, "\(reason) was there before, and its end must not start the camera")
        }
        XCTAssertEqual(CameraPause.reason(now: .call, new: .background), .call, "leaving the app because of a call")
        XCTAssertEqual(CameraPause.reason(now: nil, new: .heat), .heat)
        XCTAssertTrue(CameraPause.player.closesFile)
    }

    // MARK: On the screen

    private let now = Date(timeIntervalSince1970: 1_000_000)

    func testAPauseIsCalm() {
        var state = FilmingState(startedAt: now, watch: .recording)
        state.canPause = true
        state.pause = .player
        state.pausedAt = now.addingTimeInterval(120)
        let later = now.addingTimeInterval(900)
        XCTAssertEqual(state.scene(at: later), .paused)
        XCTAssertNil(state.scene(at: later).loud)
        XCTAssertEqual(state.filmed(at: later), 120, "the clock stands")
        // The player stopped the Watch too, which is no reason for an alarm now.
        state.watch = .notRecording("App trên Watch đang mở nhưng không ghi.")
        state.isWatchMissing = true
        XCTAssertEqual(state.scene(at: later), .paused)
        XCTAssertTrue(state.pausedText.contains("Watch đều không ghi"))
        XCTAssertFalse(state.canCallWatch)
        // Any other reason is one.
        state.pause = .heat
        XCTAssertNotNil(state.scene(at: later).loud)
        XCTAssertTrue(state.canCallWatch)
    }

    func testNothingClaimsToFilmBeforeTheFirstPicture() {
        var state = FilmingState(startedAt: now, watch: .recording)
        state.isOpening = true
        XCTAssertEqual(state.scene(at: now), .busy("Đang mở camera…"))
        state.isOpening = false
        XCTAssertEqual(state.scene(at: now), .filming(nil, nil))
    }

    func testTheSessionBeforeCanGoOnFromTheSetUp() {
        var state = SetupState(watch: WatchLine("Đã kết nối với Watch", .good))
        XCTAssertTrue(state.canReopenNow, "everybody agreed when it began")
        state.isLandscape = false
        XCTAssertFalse(state.canReopenNow)
        state.isLandscape = true
        state.safety = .stop("Bộ nhớ iPhone sắp hết", advice: "Xoá bớt video.")
        XCTAssertFalse(state.canReopenNow)
    }

    // MARK: Going on after a Stop

    private let stopped = 1_000_000.0

    private func rule(minutes: Double = 5, word: (WatchState, id: String, last: String?)? = (.ready, "", "s"), heardAfter: Double = 3, freeBytes: Int64? = nil,
                      _ change: (inout LastFilm) -> Void = { _ in }) -> ReopenRule {
        var last = LastFilm(info: SessionInfo(sessionID: "s", playerID: "p", racketHand: .right, watchWrist: .right), endedAt: stopped)
        change(&last)
        let watch = word.map { word in
            (status: WatchStatus(sessionID: word.id, state: word.0, sampleCount: 0, rateHz: 0, battery: 1, queued: 0, lastSession: word.last), heardAt: stopped + heardAfter)
        }
        return ReopenRule(last, watch: watch, freeBytes: freeBytes, now: stopped + minutes * 60)
    }

    func testASessionGoesOnWhileBothDevicesHaveIt() {
        XCTAssertEqual(rule(), .offer, "the Watch sleeps soon after a Stop, so its last word counts")
        XCTAssertEqual(rule(minutes: 29.9), .offer)
        XCTAssertEqual(rule(minutes: 30.1), .no(.tooLate))
        XCTAssertEqual(rule(heardAfter: -3), .no(.watchIsSilent), "said before the Stop")
        XCTAssertEqual(rule(word: nil), .no(.watchIsSilent))
        XCTAssertEqual(rule(word: (.ready, "", nil)), .no(.watchIsSilent), "an older app on the Watch does not say it")
        XCTAssertEqual(rule(word: (.ready, "", "other")), .no(.watchIsSilent))
        XCTAssertEqual(rule { $0.isRemoved = true }, .no(.filmRemoved))
        XCTAssertEqual(rule { $0.hasRoomForParts = false }, .no(.tooManyParts))
        XCTAssertEqual(rule(freeBytes: CaptureSafety.reserveBytes - 1), .no(.noRoom))
        XCTAssertEqual(rule(freeBytes: CaptureSafety.reserveBytes), .offer)
    }

    func testAWatchThatStillRecordsDecides() {
        XCTAssertEqual(rule(minutes: 90, word: (.recording, "s", nil), heardAfter: 90 * 60 - 3), .offer, "no matter how long ago the Stop was")
        XCTAssertEqual(rule(word: (.recording, "other", nil), heardAfter: 297), .no(.watchIsElsewhere))
        XCTAssertEqual(rule(minutes: 90, word: (.recording, "s", nil), heardAfter: 60), .no(.tooLate), "nobody knows whether it still does")
    }

    func testWithoutAWatchNobodyHasToAnswer() {
        XCTAssertEqual(rule(word: nil) { $0.isWithoutWatch = true }, .offer)
        XCTAssertEqual(rule(minutes: 31, word: nil) { $0.isWithoutWatch = true }, .no(.tooLate))
        XCTAssertEqual(rule(word: (.recording, "other", nil), heardAfter: 297) { $0.isWithoutWatch = true }, .no(.watchIsElsewhere))
    }

    func testTheLastFilmIsFoundOnTheDisk() async throws {
        let fixture = try SessionFixture()
        let repository = fixture.repository
        var last = try await repository.lastFilm()
        XCTAssertNil(last)
        func session(_ id: String, _ minute: Int) -> SessionInfo {
            SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right, startedAt: "2026-01-12T10:\(minute):00Z")
        }
        try await repository.create(session("filmed", 10))
        try await repository.openFilm(film(100, 100), session: "filmed")
        try await repository.updateWork("filmed") { $0.clock = ClockAnchor(unix: 5000, uptime: 100) }
        try await repository.extendFilm("filmed", to: 160)
        try await repository.create(session("watch", 20))
        last = try await repository.lastFilm()
        XCTAssertEqual(last?.id, "filmed", "one of the Watch alone does not count")
        XCTAssertEqual(last?.endedAt, 5060, "never stopped, so the end of its film counts")
        try await repository.updateWork("filmed") { $0.stoppedAt = 5400 }
        last = try await repository.lastFilm()
        XCTAssertEqual(last?.endedAt, 5400, "stopped in a pause: the half hour begins with the Stop")
        XCTAssertEqual(last?.hasRoomForParts, true)
        XCTAssertEqual(last?.isWithoutWatch, false)
    }

    func testLinesOfBeforeDoNotHoldForAPhonePutDownAnew() async throws {
        let fixture = try SessionFixture()
        let (repository, id) = (fixture.repository, fixture.id)
        try await fixture.send()
        try await fixture.addVideo()
        let start = SessionFixture.videoStart
        try await repository.forgetLines(from: start + 100, session: id)
        let spans = try await repository.bundle(id).spans
        XCTAssertNotNil(spans.record(at: start + 99))
        XCTAssertNil(spans.record(at: start + 100))
        XCTAssertTrue(spans.hasLines)
        XCTAssertEqual(spans.validFrom(markedAt: start + 130), start + 100, "it stands still since Start")
    }

    // MARK: Looking back in a pause

    func testClosedFilmsShowTheSwings() throws {
        let folder = SessionFixture.temporary()
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        for (part, start) in [(1, 300.0), (2, 100.0)] {
            try Data([1]).write(to: VideoParts.video(part, in: folder))
            try FrameTimes.encode((0..<60 * 60).map { start + Double($0) / 60 }).write(to: VideoParts.frames(part, in: folder))
        }
        // Being closed when nothing was in it yet.
        try FrameTimes.encode([]).write(to: VideoParts.frames(3, in: folder))
        try Data([1]).write(to: VideoParts.video(3, in: folder))
        var log = SwingLog()
        log.add([99.5, 110, 130])
        log.add([110.1, 130.2, 220, 310])
        XCTAssertEqual(log.times, [99.5, 110, 130, 220, 310], "every status tells the last ones again")
        let films = ClosedFilm.all(in: folder, swings: log.times)
        XCTAssertEqual(films.map(\.part), [2, 1], "in the order of filming")
        XCTAssertEqual(films[0].stops, [0, 8, 28])
        XCTAssertEqual(films[1].stops, [8])
        XCTAssertEqual(films[0].duration, 60, accuracy: 0.1)
        XCTAssertEqual(films[0].stop(after: 0), 8)
        XCTAssertEqual(films[0].stop(after: 8), 28)
        XCTAssertNil(films[0].stop(after: 28))
        XCTAssertEqual(films[0].stop(before: 28.5), 8, "a second tap goes further back")
        XCTAssertEqual(films[0].stop(before: 35), 28)
        XCTAssertNil(films[0].stop(before: 0))
    }
}
