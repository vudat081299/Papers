import Foundation
import TennisCore
import XCTest
@testable import PhoneLogic

/// The step that finds the parts with a ball in play, with and without a Watch.
final class PlaysPipelineTests: XCTestCase {
    private let start = SessionFixture.videoStart

    override func tearDown() { FakeMedia.reset() }

    private func filmOnly(_ id: String = "phone", in repository: SessionRepository, addVideo: (String) async throws -> Void) async throws {
        try await repository.create(SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right))
        try await addVideo(id)
        let device = DeviceInfo.iPhone(id: "x", model: nil, os: nil, videoHeight: 1080, frameRate: 60, audioRate: 48_000)
        try await repository.openFilm(FilmRecord(device: device, keeps: .all, fromT: start - 1, toT: start + 170, withoutWatch: true), session: id)
    }

    func testASessionWithoutAWatchHasOnlyItsPlays() async throws {
        let fixture = try SessionFixture()
        let repository = fixture.repository
        try await filmOnly(in: repository) { try await fixture.addVideo(to: $0) }
        FakeMedia.sounds.hits = [start + 20, start + 21, start + 100]
        let pipeline = AnalysisPipeline(repository: repository)
        var state = try await pipeline.state("phone")
        XCTAssertEqual(state, .queued)
        let steps = Steps()
        state = try await pipeline.run("phone") { step, _ in steps.add(step) }
        XCTAssertEqual(state, .done)
        XCTAssertEqual(steps.all, [.plays])
        let bundle = try await repository.bundle("phone")
        XCTAssertEqual(bundle.plays?.plays.map(\.hits), [2, 1])
        XCTAssertNil(bundle.sync)
        XCTAssertNil(bundle.strokes)
        XCTAssertTrue(repository.isReadyForWeb("phone"))
        let cards = try await SessionCard.all(in: SessionLibrary(own: repository, copies: CopyStore(folder: SessionFixture.temporary())))
        XCTAssertEqual(cards.first?.isFilmOnly, true)
        XCTAssertEqual(cards.first?.playSeconds ?? 0, 13, accuracy: 0.01)
        XCTAssertNil(cards.first?.strokeCount)
        XCTAssertEqual(PlayTimeline(bundle)?.seconds ?? 0, 171, accuracy: 0.01)

        try await repository.deleteVideo("phone")
        state = try await pipeline.state("phone")
        XCTAssertEqual(state, .done, "the plays stay known")
    }

    func testJoinedWithAWatchItBecomesASessionLikeAnyOther() async throws {
        let fixture = try SessionFixture()
        let repository = fixture.repository
        try await filmOnly(in: repository) { try await fixture.addVideo(to: $0) }
        FakeMedia.sounds.hits = [start + 20]
        FakeMedia.sounds.claps = [2.0, 69, 149].map { (t: Double) -> [Double] in [start + t, start + t + 0.5, start + t + 1.7] }
        let pipeline = AnalysisPipeline(repository: repository)
        _ = try await pipeline.run("phone") { _, _ in }
        try await fixture.send()
        try await repository.merge(video: "phone", intoWatch: fixture.id)
        let steps = Steps()
        _ = try await pipeline.run(fixture.id) { step, _ in steps.add(step) }
        XCTAssertEqual(steps.all, [.sync, .detect, .plays, .locate])
        XCTAssertEqual(FakeMedia.timesHeard, 2, "once alone, once to match the clocks")
        let bundle = try await repository.bundle(fixture.id)
        XCTAssertFalse(bundle.isFilmOnly)
        XCTAssertNil(bundle.film?.withoutWatch)
        XCTAssertEqual(bundle.film?.toT, start + 170)
        XCTAssertEqual(bundle.plays?.plays.reduce(0) { $0 + $1.strokes }, SessionFixture.strokeTimes.count)
        XCTAssertEqual(bundle.plays?.plays.reduce(0) { $0 + $1.hits }, 1)
    }

    func testANewClockMovesThePlaysWithoutListeningAgain() async throws {
        let fixture = try SessionFixture()
        let repository = fixture.repository
        try await fixture.send()
        try await fixture.addVideo(calibrated: false)
        FakeMedia.sounds.claps = [2.0, 69, 149].map { (t: Double) -> [Double] in [start + t, start + t + 0.5, start + t + 1.7] }
        let pipeline = AnalysisPipeline(repository: repository)
        var state = try await pipeline.run(fixture.id) { _, _ in }
        XCTAssertEqual(state, .needsCalibration)
        let first = try await repository.bundle(fixture.id).plays
        try await repository.setClock(SyncRecord(a: 1, b: start - 5000 + 1, status: .unverified), session: fixture.id)
        state = try await pipeline.state(fixture.id)
        XCTAssertEqual(state, .queued)
        _ = try await pipeline.run(fixture.id) { _, _ in }
        let second = try await repository.bundle(fixture.id).plays
        XCTAssertNotEqual(first, second)
        XCTAssertEqual(first?.hits, second?.hits)
        XCTAssertEqual(FakeMedia.timesHeard, 1)
    }

    func testAFilmWithRestsLeftOutIsNotCalledBroken() async throws {
        let fixture = try SessionFixture()
        let repository = fixture.repository
        try await fixture.send()
        try await fixture.addVideo()
        // Nothing is stored between the minutes 0:30 and 2:00.
        let frames = try await repository.frames(fixture.id).filter { $0 < start + 30 || $0 > start + 120 }
        try FrameTimes.encode(frames).write(to: repository.folder(fixture.id).appendingPathComponent(SessionStore.File.frames))
        try await repository.write(SyncRecord(a: 1, b: start - 5001, status: .ok), SessionStore.File.sync, session: fixture.id)
        try await repository.updateWork(fixture.id) { $0.wearer = [.init(tVideo: self.start, position: Point2(x: 1, y: 4))] }
        FakeMedia.isBroken = { $0 > 30.2 && $0 < 119.8 }
        FakeMedia.people = { _ in [] }
        let state = try await AnalysisPipeline(repository: repository).run(fixture.id) { _, _ in }
        if case .failed = state { XCTFail("\(state)") }
        let work = try await repository.work(fixture.id)
        XCTAssertEqual(work.unreadableFrames, 0)
        XCTAssertGreaterThan(work.readFrames, 0)
    }

    func testAFilmWhoseWatchNeverCameCanGoOnAlone() async throws {
        let fixture = try SessionFixture()
        let repository = fixture.repository
        try await filmOnly(in: repository) { try await fixture.addVideo(to: $0) }
        try await repository.openFilm(FilmRecord(device: try await repository.filmRecord("phone")!.device, keeps: .all, fromT: start, toT: start), session: "phone")
        var film = try await repository.filmRecord("phone")!
        film.withoutWatch = nil
        try await repository.write(film, SessionStore.File.film, session: "phone")
        let pipeline = AnalysisPipeline(repository: repository)
        var state = try await pipeline.state("phone")
        XCTAssertEqual(state, .waitingForWatch(received: 0, total: nil))
        try await repository.doWithoutWatch("phone")
        state = try await pipeline.state("phone")
        XCTAssertEqual(state, .queued)
    }
}

/// The steps of an analysis in the order in which they were first reported.
final class Steps: @unchecked Sendable {
    private let lock = NSLock()
    private var stored: [AnalysisStep] = []
    func add(_ step: AnalysisStep) { lock.withLock { if stored.last != step { stored.append(step) } } }
    var all: [AnalysisStep] { lock.withLock { stored } }
}
