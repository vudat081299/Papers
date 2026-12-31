import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// The parts with a ball in play after the session, and `film.json`.
final class PlaysTests: XCTestCase {
    private let device = DeviceInfo.iPhone(id: "phone", model: nil, os: nil, videoHeight: 1080, frameRate: 60, audioRate: 48_000)

    /// Filmed from 1000 to 1600 s without a Watch; Start was pressed at 999 and Stop at 1700, and nothing is stored from 1200 to 1300.
    private func bundle(hits: [Double], strokes: [Double] = [], keeps: FilmRecord.Keeps = .all) -> SessionBundle {
        var bundle = SessionBundle(info: SessionInfo(sessionID: "s", playerID: "p", racketHand: .right, watchWrist: .right))
        bundle.hasVideo = true
        bundle.frames = stride(from: 1_000.0, through: 1_600, by: 0.1).filter { $0 < 1_200 || $0 > 1_300 }
        bundle.film = FilmRecord(device: device, keeps: keeps, fromT: 999, toT: 1_700, withoutWatch: strokes.isEmpty ? true : nil)
        if !strokes.isEmpty {
            bundle.strokes = StrokeFile(modelVersion: "m", strokes: strokes.map { StrokeEvent(eventID: "\($0)", tWatch: $0, tVideo: $0, peakDPS: 1, kind: .forehand, confidence: 1) })
        }
        bundle.plays = PlaySearch.file(hits: hits, in: bundle)
        bundle.work.clock = ClockAnchor(unix: 1_768_000_000, uptime: 0)
        return bundle
    }

    func testTheTimelineCountsOnlyWhatIsThere() throws {
        let timeline = try XCTUnwrap(PlayTimeline(bundle(hits: [1_100, 1_102, 1_199, 1_400])))
        XCTAssertEqual(timeline.seconds, 701, accuracy: 0.01)
        XCTAssertEqual(timeline.stored.count, 2)
        XCTAssertEqual(timeline.plays.map(\.start), [98, 197, 398].map { $0 }, accuracy: 0.11)
        XCTAssertEqual(timeline.plays.map(\.isSure), [true, false, false])
        XCTAssertEqual(timeline.plays[0].seconds, 8, accuracy: 0.11)
        XCTAssertEqual(timeline.plays[1].seconds, 4, accuracy: 0.2, "the film breaks off in it")
        XCTAssertEqual(timeline.clips[2].range.lowerBound, 397, accuracy: 0.11, "movie seconds")
        XCTAssertEqual(timeline.sessionTime(ofMovie: 397), 398, accuracy: 1e-6)
        XCTAssertEqual(try XCTUnwrap(timeline.date(ofMovie: 0)).timeIntervalSince1970, 1_768_001_000, accuracy: 0.01)
        XCTAssertEqual(timeline.number.caption, "giây có bóng\ntrên 12 phút")
    }

    func testAShortSessionIsCountedInSeconds() throws {
        XCTAssertEqual([42, 60, 142, 599.6, 5_520].map(Format.exactDuration), ["42 giây", "1 phút", "2 phút 22 giây", "10 phút", "1 giờ 32 phút"])
        let timeline = try XCTUnwrap(PlayTimeline(bundle(hits: stride(from: 1_020.0, to: 1_110, by: 2).map { $0 })))
        XCTAssertEqual(timeline.number.value, "1:34")
        XCTAssertEqual(timeline.headline, "1 phút 34 giây có bóng trong 12 phút")
    }

    func testWhatLeavingOutTheRestsWouldSave() throws {
        let timeline = try XCTUnwrap(PlayTimeline(bundle(hits: [1_058, 1_400])))
        // The first minute, one second more of the play that crosses its end, and six seconds later on.
        XCTAssertEqual(timeline.shortSeconds, 67, accuracy: 0.3)
        XCTAssertEqual(try XCTUnwrap(timeline.savedShare), 1 - 67.0 / 500, accuracy: 0.01)
        for keeps in [FilmRecord.Keeps.plays, .thinned] { XCTAssertNil(PlayTimeline(bundle(hits: [1_400], keeps: keeps))?.savedShare, "already done") }
        XCTAssertNil(PlayTimeline(bundle(hits: []))?.savedShare, "nothing was heard, so nothing is known to be a rest")
    }

    func testThePlaysFollowTheStrokesTheClockAndTheConstants() {
        var session = bundle(hits: [1_100], strokes: [1_400])
        XCTAssertTrue(PlaySearch.isCurrent(session))
        XCTAssertEqual(session.plays?.plays.map(\.strokes), [0, 1])
        session.strokes?.strokes[0].tVideo = 1_410
        XCTAssertFalse(PlaySearch.isCurrent(session), "the clocks were matched anew")
        session.plays = PlaySearch.file(hits: [1_100], in: session)
        XCTAssertTrue(PlaySearch.isCurrent(session))
        session.plays?.config["play_before"] = 9
        XCTAssertFalse(PlaySearch.isCurrent(session))
        session.plays = nil
        XCTAssertFalse(PlaySearch.isCurrent(session))
    }

    func testAnExportSaysTheRealTime() throws {
        let timeline = try XCTUnwrap(PlayTimeline(bundle(hits: [1_100, 1_102, 1_400])))
        let export = PlayExport.all(of: timeline)
        XCTAssertEqual(export.seconds, 14, accuracy: 0.3)
        XCTAssertTrue(export.label(at: 0.5).hasSuffix("phút 1:38"))
        XCTAssertTrue(export.label(at: 10).hasSuffix("phút 6:40"), export.label(at: 10))
        XCTAssertTrue(export.label(at: 99).hasSuffix("phút 6:44"), "past the end the time stands still")
        XCTAssertTrue(export.fileName.hasPrefix("Tennis 2026-01-"))
        XCTAssertTrue(export.fileName.hasSuffix(".mov"))
        XCTAssertFalse(export.fileName.contains(":"))
        XCTAssertTrue(PlayExport.one(timeline.plays[1], of: timeline).printsTimeAtFirst)
        XCTAssertFalse(export.printsTimeAtFirst)
    }

    func testSpansOfAFilm() {
        let spans = FilmSpans(frames: [0, 0.1, 0.2, 5, 5.1, 9])
        XCTAssertEqual(spans.spans, [0...0.2, 5...5.1, 9...9])
        XCTAssertEqual(spans.holes, [0.2...5, 5.1...9])
        XCTAssertTrue(spans.contains(5.05))
        XCTAssertFalse(spans.contains(3))
        XCTAssertTrue(spans.contains(4.8, reach: 0.25))
        XCTAssertEqual(spans.parts(of: 0.1...5.05), [0.1...0.2, 5...5.05])
        XCTAssertEqual(FilmSpans(frames: []).spans, [])
    }

    func testFewPicturesAreNoBreak() {
        let frames = [0, 0.1, 1.1, 2.1, 2.2, 5, 6]
        XCTAssertEqual(FilmSpans(frames: frames, keeps: .thinned).spans, [0...2.2, 5...6])
        XCTAssertEqual(FilmSpans(frames: frames, keeps: .plays).spans.count, 5)
        XCTAssertEqual(FilmSpans(frames: frames, keeps: .all), FilmSpans(frames: frames))
    }

    func testOnlyStrokesInTheFilmAreAskedAbout() {
        func filmed(_ frames: [Double], _ keeps: FilmRecord.Keeps) -> Set<String> {
            var session = bundle(hits: [], strokes: [10, 60, 120], keeps: keeps)
            session.sync = SyncRecord(a: 1, b: 0, status: .ok)
            session.events = session.strokes?.strokes ?? []
            session.frames = frames
            return session.filmed
        }
        let tenth = stride(from: 0.0, through: 150, by: 0.1)
        XCTAssertEqual(filmed(tenth.filter { $0 <= 40 || $0 >= 100 }, .all), ["10.0", "120.0"], "the player had paused from 40 to 100 s")
        XCTAssertEqual(filmed(stride(from: 0.0, through: 150, by: 0.5).map { $0 }, .thinned), ["10.0", "60.0", "120.0"], "two pictures a second are no pause")
        XCTAssertEqual(filmed([], .all), [])
    }

    func testAFrameIsAsLongAsWhereEveryPictureIsKept() {
        var session = bundle(hits: [])
        for rate in [30.0, 60] {
            let whole = (0..<Int(60 * rate)).map { Double($0) / rate }
            session.frames = whole + stride(from: 60.0, through: 3_600, by: 0.5)
            XCTAssertEqual(session.frameSeconds, 1 / rate, accuracy: 1e-6)
            // One picture lost at the start.
            session.frames.remove(at: 3)
            XCTAssertEqual(session.frameSeconds, 1 / rate, accuracy: 1e-6)
        }
        session.frames = [5]
        XCTAssertEqual(session.frameSeconds, 1.0 / 60)
    }

    // MARK: film.json

    private func repository() -> SessionRepository { SessionRepository(sessions: SessionFixture.temporary(), work: SessionFixture.temporary()) }

    private func film(_ from: Double, keeps: FilmRecord.Keeps = .all, withoutWatch: Bool? = nil) -> FilmRecord {
        FilmRecord(device: device, keeps: keeps, fromT: from, toT: from, withoutWatch: withoutWatch)
    }

    func testFilmingAgainGoesOnWithTheSameRecord() async throws {
        let repository = repository()
        try await repository.create(SessionInfo(sessionID: "s", playerID: "p", racketHand: .right, watchWrist: .right))
        try await repository.openFilm(film(100, keeps: .plays, withoutWatch: true), session: "s")
        try await repository.extendFilm("s", to: 400)
        try await repository.extendFilm("s", to: 300)
        try await repository.openFilm(film(500), session: "s")
        let record = try await repository.filmRecord("s")
        XCTAssertEqual(record?.fromT, 100)
        XCTAssertEqual(record?.toT, 500)
        XCTAssertEqual(record?.keeps, .plays, "something was left out")
        XCTAssertNil(record?.withoutWatch, "the second time there was one")
    }

    func testAFilmThatWasNotClosedEndsWithItsLastPicture() async throws {
        let repository = repository()
        try await repository.create(SessionInfo(sessionID: "s", playerID: "p", racketHand: .right, watchWrist: .right))
        try await repository.openFilm(film(100), session: "s")
        try FrameTimes.encode([101, 102, 160]).write(to: repository.folder("s").appendingPathComponent(SessionStore.File.frames))
        try Data("100".utf8).write(to: repository.videoURL("s"))
        try await repository.closeInterrupted("s") { _ in 100 }
        var end = try await repository.filmRecord("s")?.toT
        XCTAssertEqual(end, 160)
        // A rest at the end leaves no picture; the time noted while filming tells of it.
        try await repository.extendFilm("s", to: 190)
        try await repository.closeInterrupted("s") { _ in 100 }
        end = try await repository.filmRecord("s")?.toT
        XCTAssertEqual(end, 190)
    }

    // MARK: Taking the rests out

    func testAShortFilmTakesThePlaceOfTheOldOneWhole() async throws {
        let repository = repository()
        try await repository.create(SessionInfo(sessionID: "s", playerID: "p", racketHand: .right, watchWrist: .right))
        let folder = repository.folder("s")
        try Data("old".utf8).write(to: repository.videoURL("s"))
        let short = ShortFilm(session: folder)
        try short.begin()
        try Data("new".utf8).write(to: short.video)
        try await repository.useShortFilm("s")
        XCTAssertEqual(try String(contentsOf: repository.videoURL("s"), encoding: .utf8), "old", "it was not finished")

        try short.begin()
        // The app was closed after the first of the files had moved.
        try Data("times".utf8).write(to: short.frames)
        try Data("film".utf8).write(to: short.film)
        try short.markReady()
        try await repository.useShortFilm("s")
        XCTAssertEqual(try String(contentsOf: folder.appendingPathComponent(SessionStore.File.frames), encoding: .utf8), "times")
        XCTAssertEqual(try String(contentsOf: folder.appendingPathComponent(SessionStore.File.film), encoding: .utf8), "film")
        XCTAssertFalse(FileManager.default.fileExists(atPath: folder.appendingPathComponent("short").path))
    }
}

private func XCTAssertEqual(_ a: [Double], _ b: [Double], accuracy: Double, line: UInt = #line) {
    XCTAssertEqual(a.count, b.count, line: line)
    for (one, other) in zip(a, b) { XCTAssertEqual(one, other, accuracy: accuracy, line: line) }
}
