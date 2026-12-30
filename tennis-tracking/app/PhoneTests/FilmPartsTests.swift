import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// A film in several parts: what is to become of them, and that no part is lost whenever the app is closed. The films are made up; each holds its name.
final class FilmPartsTests: XCTestCase {
    private struct Closed: Error {}

    /// Ends the app after so many changes on the disk.
    private final class Fuse: @unchecked Sendable {
        private(set) var left: Int
        init(_ steps: Int) { left = steps }
        func step() throws {
            left -= 1
            if left == 0 { throw Closed() }
        }
    }

    private func film(_ name: String, _ part: Int, from start: Double, seconds: Double, in folder: URL) throws {
        try Data(name.utf8).write(to: VideoParts.video(part, in: folder))
        try FrameTimes.encode((0..<Int(seconds * 60)).map { start + Double($0) / 60 }).write(to: VideoParts.frames(part, in: folder))
    }

    private func name(_ part: Int, in folder: URL) -> String? { try? String(contentsOf: VideoParts.video(part, in: folder), encoding: .utf8) }

    // MARK: The plan

    private func part(_ number: Int, _ times: ClosedRange<Double>?, bytes: Int64 = 1000, format: String? = "hevc") -> JoinPlan.Part {
        JoinPlan.Part(number: number, firstT: times?.lowerBound, lastT: times?.upperBound, count: times == nil ? 0 : 100, bytes: bytes, format: format)
    }

    func testPartsAreJoinedInTheOrderOfFilming() {
        XCTAssertEqual(JoinPlan([part(1, 100...200)], freeBytes: 0), .nothing)
        XCTAssertEqual(JoinPlan([part(1, 100...200), part(2, 300...400), part(3, 500...600)], freeBytes: nil), .join(order: [1, 2, 3], deletes: [2, 3]))
        // An earlier version made the longest part the main one.
        XCTAssertEqual(JoinPlan([part(1, 300...900), part(2, 100...200)], freeBytes: nil), .join(order: [2, 1], deletes: [2]))
    }

    func testAPartThatNeverHeldAnythingIsNoReasonToKeepTheOthersApart() {
        XCTAssertEqual(JoinPlan([part(1, 100...200), part(2, 300...304, format: nil)], freeBytes: nil), .single(1, deletes: [2]))
        XCTAssertEqual(JoinPlan([part(1, nil, format: nil), part(2, 300...400)], freeBytes: nil), .single(2, deletes: [1]))
        XCTAssertEqual(JoinPlan([part(1, 100...200), part(2, 300...304, format: nil), part(3, 500...600)], freeBytes: nil), .join(order: [1, 3], deletes: [2, 3]))
        // Even when it had been the main one; the new film takes its place.
        XCTAssertEqual(JoinPlan([part(1, nil, format: nil), part(2, 300...400), part(3, 500...600)], freeBytes: nil), .join(order: [2, 3], deletes: [2, 3]))
        XCTAssertEqual(JoinPlan([part(1, nil, format: nil)], freeBytes: nil), .keep(JoinRefusal(reason: .unreadable)), "the only film is never deleted")
    }

    func testPartsStayApartWhenTheyDoNotFitTogether() {
        XCTAssertEqual(JoinPlan([part(1, 100...200), part(2, 300...400, format: nil)], freeBytes: nil), .keep(JoinRefusal(reason: .unreadable)))
        XCTAssertEqual(JoinPlan([part(1, 100...200), part(2, nil)], freeBytes: nil), .keep(JoinRefusal(reason: .unreadable)), "a film without its times")
        XCTAssertEqual(JoinPlan([part(1, 100...200), part(2, 300...400, format: "h264")], freeBytes: nil), .keep(JoinRefusal(reason: .differs)))
        XCTAssertEqual(JoinPlan([part(1, 100...200), part(2, 150...400)], freeBytes: nil), .keep(JoinRefusal(reason: .overlaps)))
        let needed = JoinPlan.reserveBytes + 2000
        XCTAssertEqual(JoinPlan([part(1, 100...200), part(2, 300...400)], freeBytes: needed - 1), .keep(JoinRefusal(reason: .noRoom, bytes: needed)))
        XCTAssertEqual(JoinPlan([part(1, 100...200), part(2, 300...400)], freeBytes: needed), .join(order: [1, 2], deletes: [2]))
    }

    // MARK: Names

    func testAFilmGoesOnInNewFiles() throws {
        let folder = SessionFixture.temporary()
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        for (index, name) in ["first", "second", "third"].enumerated() {
            try film(name, try XCTUnwrap(VideoParts.next(in: folder)), from: Double(index) * 100, seconds: 10, in: folder)
        }
        XCTAssertEqual(VideoParts.films(in: folder), [1, 2, 3])
        XCTAssertEqual(VideoParts.next(in: folder), 4)
        XCTAssertEqual(Set(VideoParts.extraFiles(in: folder)), ["video-2.mov", "frames-2.tfrm", "video-3.mov", "frames-3.tfrm"])
        // The first file was cut off after eight seconds.
        try VideoParts.trim(1, in: folder, toSeconds: 8)
        XCTAssertEqual(VideoParts.times(1, in: folder).count, 480)
        // The player deleted the middle one: its number is not used again, or it would stand before a film that is older.
        try FileManager.default.removeItem(at: VideoParts.video(2, in: folder))
        XCTAssertEqual(VideoParts.films(in: folder), [1, 3])
        XCTAssertEqual(VideoParts.next(in: folder), 4)
        for part in 4...VideoParts.limit { try film("x", part, from: 0, seconds: 1, in: folder) }
        XCTAssertNil(VideoParts.next(in: folder))
    }

    func testTheLongestPartBecomesTheMainOneWheneverTheAppIsClosed() throws {
        var steps = 0
        while true {
            let folder = SessionFixture.temporary()
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try film("first", 1, from: 100, seconds: 10, in: folder)
            try film("second", 2, from: 200, seconds: 30, in: folder)
            try film("third", 3, from: 300, seconds: 20, in: folder)
            XCTAssertEqual(VideoParts.longest(in: folder), 2)
            let fuse = Fuse(steps)
            let wasClosed = (try? VideoParts.promote(2, in: folder, step: fuse.step)) == nil
            try VideoParts.finishSwap(in: folder)
            // The list may not even have been written yet.
            if steps > 1 || !wasClosed {
                XCTAssertEqual([1, 2, 3, 4].map { name($0, in: folder) }, ["second", nil, "third", "first"], "closed after \(steps) steps")
                XCTAssertEqual(VideoParts.times(1, in: folder).first, 200)
                XCTAssertEqual(VideoParts.times(4, in: folder).count, 600)
            }
            XCTAssertEqual(VideoParts.films(in: folder).count, 3)
            if steps > 0, !wasClosed { break }
            steps += 1
        }
        XCTAssertGreaterThan(steps, 4)
    }

    func testAMissingMainFilmGivesWay() throws {
        let folder = SessionFixture.temporary()
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try film("second", 2, from: 200, seconds: 30, in: folder)
        try VideoParts.promote(2, in: folder)
        XCTAssertEqual(name(1, in: folder), "second")
        XCTAssertEqual(VideoParts.films(in: folder), [1])
    }

    // MARK: The new film takes its place

    private func analysed() async throws -> (repository: SessionRepository, id: String) {
        let fixture = try SessionFixture()
        try await fixture.send()
        let (repository, id) = (fixture.repository, fixture.id)
        let folder = repository.folder(id)
        try film("first", 1, from: 100, seconds: 10, in: folder)
        try film("second", 2, from: 200, seconds: 20, in: folder)
        try film("third", 3, from: 300, seconds: 5, in: folder)
        try await repository.write(PlayFile(hits: [1], plays: []), SessionStore.File.plays, session: id)
        try await repository.write([PositionRecord](), SessionStore.File.positions, session: id)
        try await repository.write(SyncRecord(a: 1, b: 0, status: .failed), SessionStore.File.sync, session: id)
        try await repository.updateWork(id) {
            $0.positionsDone = true
            $0.wearer = [.init(tVideo: 105)]
            $0.joinRefused = JoinRefusal(reason: .noRoom, bytes: 5)
        }
        let short = ShortFilm(session: folder)
        try short.begin()
        try Data("joined".utf8).write(to: short.video)
        try FrameTimes.encode([1, 2, 3].flatMap { VideoParts.times($0, in: folder) }).write(to: short.frames)
        try short.markReady(deleting: [2, 3])
        return (repository, id)
    }

    /// Closed after every single change on the disk, started again, and closed again at the same place once more.
    func testAJoinedFilmIsInPlaceWheneverTheAppIsClosed() async throws {
        var steps = 0
        while true {
            let (repository, id) = try await analysed()
            let folder = repository.folder(id)
            var wasClosed = false
            for _ in 0..<2 {
                let fuse = Fuse(steps)
                do { try await repository.useShortFilm(id, step: fuse.step) } catch is Closed { wasClosed = true }
                XCTAssertTrue(VideoParts.times(1, in: folder).count == 2100 || VideoParts.films(in: folder) == [1, 2, 3], "pictures were lost after \(steps) steps")
            }
            try await repository.useShortFilm(id)
            XCTAssertEqual(name(1, in: folder), "joined", "closed after \(steps) steps")
            XCTAssertEqual(VideoParts.existing(in: folder), [1])
            XCTAssertFalse(FileManager.default.fileExists(atPath: folder.appendingPathComponent("short").path))
            let bundle = try await repository.bundle(id)
            XCTAssertEqual(bundle.frames.count, 2100)
            XCTAssertNil(bundle.plays)
            XCTAssertNil(bundle.sync, "a match that failed on one part is tried again on the whole film")
            XCTAssertFalse(bundle.work.positionsDone)
            XCTAssertNil(bundle.work.joinRefused)
            XCTAssertEqual(bundle.work.wearer.count, 1, "the answers of the player stay")
            if steps > 0, !wasClosed { break }
            steps += 1
        }
        XCTAssertGreaterThan(steps, 8)
    }

    func testAMatchThatWorkedStaysThroughTheJoin() async throws {
        let (repository, id) = try await analysed()
        try await repository.write(SyncRecord(a: 1, b: 7, status: .ok), SessionStore.File.sync, session: id)
        try await repository.useShortFilm(id)
        let sync = try await repository.bundle(id).sync
        XCTAssertEqual(sync?.b, 7, "every part is on the clock of the first one")
    }

    func testAFilmThatWasNotFinishedChangesNothing() async throws {
        let (repository, id) = try await analysed()
        let folder = repository.folder(id)
        try FileManager.default.removeItem(at: folder.appendingPathComponent("short/ready"))
        try await repository.useShortFilm(id)
        XCTAssertEqual([1, 2, 3].map { name($0, in: folder) }, ["first", "second", "third"])
        let bundle = try await repository.bundle(id)
        XCTAssertNotNil(bundle.plays)
        XCTAssertFalse(FileManager.default.fileExists(atPath: folder.appendingPathComponent("short").path))
    }

    func testPartsThatStayApartLeaveTheLongestToTheAnalysis() async throws {
        let (repository, id) = try await analysed()
        let folder = repository.folder(id)
        try FileManager.default.removeItem(at: folder.appendingPathComponent("short"))
        try await repository.settleParts(id, .keep(JoinRefusal(reason: .noRoom, bytes: 9)))
        XCTAssertEqual(name(1, in: folder), "second")
        XCTAssertEqual(VideoParts.films(in: folder), [1, 3, 4])
        let bundle = try await repository.bundle(id)
        XCTAssertEqual(bundle.filmParts, 3)
        XCTAssertEqual(bundle.work.joinRefused?.bytes, 9)
        XCTAssertNil(bundle.plays, "they were heard in another film")

        // The one that is the main one already keeps what was found in it.
        try await repository.write(PlayFile(hits: [1], plays: []), SessionStore.File.plays, session: id)
        try await repository.settleParts(id, .keep(JoinRefusal(reason: .unreadable)))
        let again = try await repository.bundle(id)
        XCTAssertNotNil(again.plays)
        XCTAssertEqual(VideoParts.films(in: folder), [1, 3, 4])
    }

    func testOneReadablePartNeedsNoJoin() async throws {
        let (repository, id) = try await analysed()
        let folder = repository.folder(id)
        try FileManager.default.removeItem(at: folder.appendingPathComponent("short"))
        try await repository.settleParts(id, .single(2, deletes: [1, 3]))
        XCTAssertEqual(name(1, in: folder), "second")
        XCTAssertEqual(VideoParts.existing(in: folder), [1])
    }

    // MARK: Around it

    func testAPartThatCannotBeReadNowKeepsItsTimes() async throws {
        let folder = SessionFixture.temporary()
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try film("a", 1, from: 0, seconds: 10, in: folder)
        try film("b", 2, from: 20, seconds: 10, in: folder)
        await VideoParts.repair(in: folder) { url in
            if url.lastPathComponent == "video-2.mov" { throw Closed() }
            return 4
        }
        XCTAssertEqual(VideoParts.times(1, in: folder).count, 240)
        XCTAssertEqual(VideoParts.times(2, in: folder).count, 600)
    }

    func testAFilmWithMeasurementsOfItsOwnIsNotMergedAway() async throws {
        let fixture = try SessionFixture()
        try await fixture.send(chunks: [0], manifest: false)
        let repository = fixture.repository
        try await fixture.addVideo()
        try await repository.create(SessionInfo(sessionID: "watch", playerID: "p", racketHand: .right, watchWrist: .right))
        do {
            try await repository.merge(video: fixture.id, intoWatch: "watch")
            XCTFail("the measurements of the first minutes would be gone")
        } catch {}
        let progress = await repository.motionProgress(fixture.id)
        XCTAssertEqual(progress.received, 1)
        XCTAssertTrue(FileManager.default.fileExists(atPath: repository.videoURL(fixture.id).path))
    }

    /// The Watch's recording arrives just as the player goes on with the film.
    func testAFilmBeingMadeIsNotMergedAway() async throws {
        let fixture = try SessionFixture()
        let repository = fixture.repository
        try await repository.create(SessionInfo(sessionID: fixture.id, playerID: "p", racketHand: .right, watchWrist: .right))
        try await fixture.addVideo()
        try await repository.updateWork(fixture.id) { $0.recordingOpen = true }
        try await repository.create(SessionInfo(sessionID: "watch", playerID: "p", racketHand: .right, watchWrist: .right))
        do {
            try await repository.merge(video: fixture.id, intoWatch: "watch")
            XCTFail("the parts still to come would have no folder")
        } catch {}
        XCTAssertTrue(FileManager.default.fileExists(atPath: repository.videoURL(fixture.id).path))
        XCTAssertFalse(FileManager.default.fileExists(atPath: repository.videoURL("watch").path))
    }

    // MARK: Lines after the phone was moved

    func testAStretchFromAnUnknownPlaceAsksForLinesOnce() async throws {
        let fixture = try SessionFixture()
        let (repository, id) = (fixture.repository, fixture.id)
        try await fixture.send()
        try await fixture.addVideo()
        let start = SessionFixture.videoStart
        var bundle = try await repository.bundle(id)
        XCTAssertNil(bundle.unmarkedAt)
        try await repository.appendCalibration(CalibrationRecord(unknown: CalibrationRecord.reopened, from: start + 80, settledT: start + 90, like: SessionFixture.calibration()), session: id)
        bundle = try await repository.bundle(id)
        let asked = try XCTUnwrap(bundle.unmarkedAt)
        XCTAssertEqual(asked, start + 91, accuracy: 0.02)
        XCTAssertNotNil(bundle.calibration(at: start + 79))
        XCTAssertNil(bundle.calibration(at: start + 85))

        try await repository.updateWork(id) { $0.wearer = [.init(tVideo: start + 5), .init(tVideo: start + 100)] }
        var record = SessionFixture.calibration()
        record.validFrom = asked
        try await repository.recalibrate(record, session: id)
        bundle = try await repository.bundle(id)
        XCTAssertNil(bundle.unmarkedAt)
        XCTAssertNotNil(bundle.calibration(at: start + 90))
        XCTAssertNil(bundle.calibration(at: start + 85), "while it was moved, no lines hold")
        XCTAssertEqual(bundle.work.wearer.map(\.tVideo), [start + 5], "who the player was in the first part stays known")
    }

    func testTheStoryTellsWhyPartsStayApart() throws {
        var session = AnalysisStory.Session(hasVideo: true, strokes: 9, isClockMatched: true, isLocated: true)
        session.filmParts = 3
        var story = try XCTUnwrap(AnalysisStory(.running(.join, 0.4), session: session))
        XCTAssertEqual(story.steps.first?.kind, .join)
        XCTAssertFalse(story.words.contains("dài nhất"))
        session.apart = JoinRefusal(reason: .noRoom, bytes: 5_000_000_000)
        session.missingBytes = 2_000_000_000
        story = try XCTUnwrap(AnalysisStory(.done, session: session))
        XCTAssertTrue(story.words.contains("3 đoạn"))
        XCTAssertTrue(story.choices.isEmpty, "there is nothing to do here as long as the phone is full")
        session.missingBytes = 0
        story = try XCTUnwrap(AnalysisStory(.done, session: session))
        XCTAssertEqual(story.choices.map(\.request), [.joinAgain])
        session.apart = nil
        session.filmParts = 1
        XCTAssertNil(AnalysisStory(.done, session: session))
        session.unmarkedAt = 90
        story = try XCTUnwrap(AnalysisStory(.done, session: session))
        XCTAssertEqual(story.choices.map(\.request), [.calibrate])
        XCTAssertTrue(story.canSkipPlaces)
    }
}
