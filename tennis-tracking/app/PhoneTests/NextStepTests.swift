import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class NextStepTests: XCTestCase {
    private func session(_ change: (inout SessionBundle) -> Void = { _ in }) -> SessionBundle {
        var bundle = SessionBundle(info: SessionInfo(sessionID: "s", playerID: "p", racketHand: .right, watchWrist: .right))
        bundle.hasVideo = true
        bundle.sync = SyncRecord(a: 1, b: 0, status: .ok)
        bundle.strokes = StrokeFile(modelVersion: "m", strokes: [])
        bundle.calibrations = [SessionFixture.calibration()]
        change(&bundle)
        return bundle
    }

    private func check(_ expected: NextStep, model: String? = "m", line: UInt = #line, _ change: (inout SessionBundle) -> Void = { _ in }) {
        XCTAssertEqual(NextStep(session(change), model: model), expected, line: line)
    }

    func testStepsFollowWhatIsOnDisk() {
        check(.matchClocks) { $0.sync = nil; $0.strokes = nil }
        check(.findStrokes) { $0.strokes = nil }
        check(.findStrokes) { $0.work.namesStale = true }
        check(.findStrokes, model: "newer")
        // Strokes named by a model that cannot be loaded any more are better than none.
        check(.locate, model: nil)
        check(.locate)
        check(.rest(.needsCalibration)) { $0.calibrations = [] }
        check(.findStrokes) { $0.hasVideo = false; $0.sync = nil; $0.strokes = nil }
        check(.rest(.noVideo)) { $0.hasVideo = false; $0.sync = nil }
        check(.rest(.done)) { $0.hasVideo = false; $0.work.videoRemoved = true }
    }

    func testThePlaysAreLookedForInEveryFilm() {
        check(.findPlays) { $0.frames = [0, 1] }
        check(.findPlays) { $0.frames = [0, 1]; $0.sync?.status = .failed }
        check(.findPlays) { $0.frames = [0, 1]; $0.work.positionsDone = true }
        check(.locate) { $0.frames = [0, 1]; $0.plays = PlaySearch.file(hits: [0.5], in: $0) }
        check(.rest(.done)) { $0.frames = [0, 1]; $0.hasVideo = false; $0.work.videoRemoved = true }
    }

    func testAFilmWithoutAWatchHasOneStep() {
        func alone(_ change: @escaping (inout SessionBundle) -> Void = { _ in }) -> (inout SessionBundle) -> Void {
            { bundle in
                (bundle.sync, bundle.strokes, bundle.calibrations, bundle.frames) = (nil, nil, [], [0, 1])
                let device = DeviceInfo.iPhone(id: "x", model: nil, os: nil, videoHeight: 1080, frameRate: 60, audioRate: nil)
                bundle.film = FilmRecord(device: device, keeps: .all, fromT: 0, toT: 1, withoutWatch: true)
                change(&bundle)
            }
        }
        check(.findPlays, alone())
        check(.rest(.done), alone { $0.plays = PlaySearch.file(hits: [], in: $0) })
        check(.rest(.noVideo), alone { $0.hasVideo = false })
        check(.rest(.done), alone { $0.hasVideo = false; $0.work.videoRemoved = true })
        check(.rest(.done), alone { $0.frames = [] })
        check(.matchClocks, alone { $0.film?.withoutWatch = nil })
    }

    func testAFailedMatchStillGetsItsStrokesNamed() {
        check(.findStrokes) { $0.sync?.status = .failed; $0.strokes = nil }
        check(.rest(.blocked(NextStep.message(for: .noClaps)))) { $0.sync?.status = .failed; $0.work.syncFailure = .noClaps }
    }

    func testPartsAreJoinedBeforeAnythingElse() {
        func join(_ films: [Int], freeBytes: Int64? = 100, _ change: (inout SessionWork) -> Void = { _ in }) -> NextStep? {
            var work = SessionWork()
            change(&work)
            return NextStep.join(films: films, work: work, freeBytes: freeBytes)
        }
        XCTAssertEqual(join([1, 2]), .joinFilm)
        XCTAssertEqual(join([2]), .joinFilm, "the main film was closed before it held a picture")
        XCTAssertNil(join([1]))
        XCTAssertNil(join([]))
        XCTAssertNil(join([1, 2]) { $0.recordingOpen = true }, "it may still be filmed on")
        XCTAssertNil(join([1, 2]) { $0.videoRemoved = true })
        // Tried once; only room comes back by itself.
        XCTAssertNil(join([1, 2]) { $0.joinRefused = JoinRefusal(reason: .differs) })
        XCTAssertNil(join([1, 2]) { $0.joinRefused = JoinRefusal(reason: .noRoom, bytes: 101) })
        XCTAssertEqual(join([1, 2]) { $0.joinRefused = JoinRefusal(reason: .noRoom, bytes: 100) }, .joinFilm)
    }

    func testOnlyAPlaceWithoutLinesAsksForThem() {
        let unknown = CalibrationRecord(unknown: CalibrationRecord.reopened, from: 0, settledT: 0, like: SessionFixture.calibration())
        check(.rest(.needsCalibration)) { $0.calibrations = [unknown] }
        check(.locate) { $0.calibrations.append(unknown) }
    }

    func testQuestionsAboutTheWearer() {
        check(.rest(.needsWearer([5]))) { $0.work.askingAt = 5; $0.work.locatedUntil = 5 }
        check(.locate) { $0.work.askingAt = 5; $0.work.locatedUntil = 5; $0.work.wearer = [.init(tVideo: 5)] }
        check(.rest(.needsWearer([7]))) { $0.work.positionsDone = true; $0.work.unsure = [.init(tVideo: 7, track: [])] }
        check(.rest(.done)) { $0.work.positionsSkipped = true; $0.work.unsure = [.init(tVideo: 7, track: [])] }
        check(.rest(.done)) { $0.work.positionsDone = true }
    }
}
