import Foundation
import TennisCore
import XCTest
@testable import PhoneLogic

/// A film in several parts through the whole analysis. The films hold their length as text.
final class JoinPipelineTests: XCTestCase {
    private let start = SessionFixture.videoStart

    override func tearDown() { FakeMedia.reset() }

    private static func wearer(_ time: Double) -> Point2 { Point2(x: 1.5 + sin(time / 3), y: 4) }

    private func answer(at seconds: Double) -> SessionWork.WearerAnswer { .init(tVideo: start + seconds, position: Self.wearer(seconds)) }

    /// 160 s with a break: pictures from 0 to 60 s and from 80 to 160 s.
    private func paused() async throws -> SessionFixture {
        let fixture = try SessionFixture()
        try await fixture.send()
        for (part, range) in [(1, 0.0..<60), (2, 80.0..<160)] {
            let folder = fixture.repository.folder(fixture.id)
            try FrameTimes.encode(stride(from: range.lowerBound, to: range.upperBound, by: 1 / 60).map { start + $0 }).write(to: VideoParts.frames(part, in: folder))
            try Data("\(range.upperBound - range.lowerBound)".utf8).write(to: VideoParts.video(part, in: folder))
        }
        try await fixture.repository.appendCalibration(SessionFixture.calibration(), session: fixture.id)
        try await fixture.repository.updateWork(fixture.id) { $0.wearer = [answer(at: 0), answer(at: 80)] }
        FakeMedia.sounds.claps = [2.0, 149].map { (t: Double) -> [Double] in [start + t, start + t + 0.5, start + t + 1.7] }
        FakeMedia.people = { time in
            let foot = SessionFixture.camera().toImage(Self.wearer(time))
            return [CGRect(x: foot.x - 30, y: foot.y - 160, width: 60, height: 160)]
        }
        return fixture
    }

    func testBothSidesOfABreakAreAnalysed() async throws {
        let fixture = try await paused()
        let (repository, id) = (fixture.repository, fixture.id)
        let pipeline = AnalysisPipeline(repository: repository)
        var state = try await pipeline.state(id)
        XCTAssertEqual(state, .queued)
        let steps = Steps()
        state = try await pipeline.run(id) { step, _ in steps.add(step) }
        XCTAssertEqual(state, .done)
        XCTAssertEqual(steps.all, [.join, .sync, .detect, .plays, .locate])
        XCTAssertEqual(FakeMedia.timesHeard, 1)
        let bundle = try await repository.bundle(id)
        XCTAssertEqual(bundle.filmParts, 1)
        XCTAssertEqual(bundle.frames.count, 140 * 60)
        XCTAssertEqual(try String(contentsOf: repository.videoURL(id), encoding: .utf8), "140.0")
        XCTAssertTrue(bundle.positions.contains { $0.seen && $0.tVideo < start + 58 })
        XCTAssertTrue(bundle.positions.contains { $0.seen && $0.tVideo > start + 82 })
        XCTAssertFalse(bundle.positions.contains { $0.tVideo > start + 62 && $0.tVideo < start + 78 }, "nobody was filmed in the break")
    }

    func testAFilmWaitingForItsWatchIsJoinedMeanwhile() async throws {
        let fixture = try await paused()
        let (repository, id) = (fixture.repository, fixture.id)
        let manifest = repository.store.url(SessionStore.File.manifest, session: id)
        let kept = try Data(contentsOf: manifest)
        try FileManager.default.removeItem(at: manifest)
        let pipeline = AnalysisPipeline(repository: repository)
        var state = try await pipeline.run(id) { _, _ in }
        guard case .waitingForWatch = state else { return XCTFail("\(state)") }
        XCTAssertEqual(VideoParts.existing(in: repository.folder(id)), [1])
        try kept.write(to: manifest)
        state = try await pipeline.run(id) { _, _ in }
        XCTAssertEqual(state, .done)
    }

    func testAFailedJoinLeavesTheLongestPartToTheAnalysis() async throws {
        let fixture = try await paused()
        let (repository, id) = (fixture.repository, fixture.id)
        FakeMedia.copyError = CocoaError(.fileReadCorruptFile)
        let pipeline = AnalysisPipeline(repository: repository)
        let steps = Steps()
        let state = try await pipeline.run(id) { step, _ in steps.add(step) }
        XCTAssertEqual(state, .done)
        XCTAssertEqual(steps.all, [.join, .sync, .detect, .plays, .locate])
        var bundle = try await repository.bundle(id)
        XCTAssertEqual(bundle.frames.first, start + 80)
        XCTAssertEqual(bundle.filmParts, 2, "nothing is deleted")
        XCTAssertEqual(bundle.work.joinRefused?.reason, .unreadable)
        XCTAssertFalse(FileManager.default.fileExists(atPath: repository.folder(id).appendingPathComponent("short").path))
        let story = try XCTUnwrap(AnalysisStory(state, session: .init(bundle)))
        XCTAssertEqual(story.choices.map(\.request), [.joinAgain])

        // Asked for again, and now it works.
        FakeMedia.copyError = nil
        try await repository.joinAgain(id)
        let again = try await pipeline.run(id) { _, _ in }
        XCTAssertEqual(again, .done)
        bundle = try await repository.bundle(id)
        XCTAssertEqual(bundle.frames.first, start)
        XCTAssertEqual(bundle.frames.count, 140 * 60)
        XCTAssertTrue(bundle.positions.contains { $0.seen && $0.tVideo < start + 58 })
    }

    func testAFullPhoneIsAskedForRoomNotForever() async throws {
        let fixture = try await paused()
        let (repository, id) = (fixture.repository, fixture.id)
        FakeMedia.copyError = CocoaError(.fileWriteOutOfSpace)
        let pipeline = AnalysisPipeline(repository: repository)
        _ = try await pipeline.run(id) { _, _ in }
        let refused = try await repository.work(id).joinRefused
        XCTAssertEqual(refused?.reason, .noRoom)
        XCTAssertGreaterThan(refused?.bytes ?? 0, JoinPlan.reserveBytes)
    }

    func testAStoppedJoinIsNotARefusal() async throws {
        let fixture = try await paused()
        let (repository, id) = (fixture.repository, fixture.id)
        let pipeline = AnalysisPipeline(repository: repository) { _, _ in throw CancellationError() }
        do {
            _ = try await pipeline.run(id) { _, _ in }
            XCTFail("the player left the app")
        } catch is CancellationError {}
        let bundle = try await repository.bundle(id)
        XCTAssertNil(bundle.work.joinRefused)
        XCTAssertEqual(bundle.filmParts, 2)
    }

    func testPlacesStayOpenWhileThePhoneStoodSomewhereUnknown() async throws {
        let fixture = try await paused()
        let (repository, id) = (fixture.repository, fixture.id)
        let unknown = CalibrationRecord(unknown: CalibrationRecord.reopened, from: start + 60, settledT: start + 80, like: SessionFixture.calibration())
        try await repository.appendCalibration(unknown, session: id)
        let pipeline = AnalysisPipeline(repository: repository)
        var state = try await pipeline.run(id) { _, _ in }
        XCTAssertEqual(state, .done)
        var bundle = try await repository.bundle(id)
        XCTAssertTrue(bundle.positions.contains { $0.seen && $0.tVideo < start + 58 })
        XCTAssertFalse(bundle.positions.contains { $0.tVideo > start + 60 }, "a row would say something about a place nobody knows")
        let asked = try XCTUnwrap(bundle.unmarkedAt)
        XCTAssertEqual(asked, start + 81, accuracy: 0.05)

        var record = SessionFixture.calibration()
        record.validFrom = asked
        try await repository.recalibrate(record, session: id)
        let answer = answer(at: 80)
        try await repository.updateWork(id) { $0.wearer.append(answer) }
        state = try await pipeline.run(id) { _, _ in }
        XCTAssertEqual(state, .done)
        bundle = try await repository.bundle(id)
        XCTAssertNil(bundle.unmarkedAt)
        XCTAssertTrue(bundle.positions.contains { $0.seen && $0.tVideo > start + 82 })
        XCTAssertTrue(bundle.positions.contains { $0.seen && $0.tVideo < start + 58 }, "the first part keeps its places")
    }
}
