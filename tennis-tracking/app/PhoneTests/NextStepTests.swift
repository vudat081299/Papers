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

    func testAFailedMatchStillGetsItsStrokesNamed() {
        check(.findStrokes) { $0.sync?.status = .failed; $0.strokes = nil }
        check(.rest(.blocked(NextStep.message(for: .noClaps)))) { $0.sync?.status = .failed; $0.work.syncFailure = .noClaps }
    }

    func testQuestionsAboutTheWearer() {
        check(.rest(.needsWearer([5]))) { $0.work.askingAt = 5; $0.work.locatedUntil = 5 }
        check(.locate) { $0.work.askingAt = 5; $0.work.locatedUntil = 5; $0.work.wearer = [.init(tVideo: 5)] }
        check(.rest(.needsWearer([7]))) { $0.work.positionsDone = true; $0.work.unsure = [.init(tVideo: 7, track: [])] }
        check(.rest(.done)) { $0.work.positionsSkipped = true; $0.work.unsure = [.init(tVideo: 7, track: [])] }
        check(.rest(.done)) { $0.work.positionsDone = true }
    }
}
