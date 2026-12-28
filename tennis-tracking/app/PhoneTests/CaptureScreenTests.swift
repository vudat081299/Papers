import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// What the camera screens say, worked out without a camera.
final class CaptureScreenTests: XCTestCase {
    // MARK: Where the phone stands

    func testTheCameraOfTheGuideMatchesTheTestSession() throws {
        // The fixture was drawn at 1× from the place recommended for 0.5×.
        let camera = CourtCamera(distance: 6, aim: Point2(x: 9, y: 5.5), lens: .wide)
        let known = SessionFixture.camera()
        for point in Court.points {
            let image = try XCTUnwrap(camera.image(of: point.position))
            XCTAssertEqual(image.x, known.toImage(point.position).x / 1920, accuracy: 0.002, point.name)
            XCTAssertEqual(image.y, known.toImage(point.position).y / 1080, accuracy: 0.002, point.name)
        }
        XCTAssertNil(camera.image(of: Point2(x: -20, y: 0)), "behind the camera")
    }

    func testTheRecommendedPlacesSeeTheWholeCourt() {
        for lens in CameraLens.allCases {
            let camera = CourtGuide.camera(lens)
            for y in [0, Court.width] {
                for x in [-2, 0, Court.length] { XCTAssertTrue(camera.sees(Point2(x: x, y: y)), "\(lens) \(x) \(y)") }
            }
        }
        XCTAssertEqual(CourtGuide.distance(.ultraWide), 6)
        XCTAssertEqual(CourtGuide.distance(.wide), 7)
        let near = CourtCamera(distance: 6, aim: CourtGuide.camera(.wide).aim, lens: .wide)
        XCTAssertFalse(near.sees(Point2(x: -2, y: Court.width)), "1× does not see enough from 6 m")
    }

    func testAPlayerAtTheRecommendedPlaceIsBigEnough() {
        let middle = Point2(x: 0, y: Court.width / 2)
        for lens in CameraLens.allCases {
            let camera = CourtGuide.camera(lens)
            for tall in [1.55, 1.7, 1.9] {
                XCTAssertTrue(FramingCheck(heights: [camera.share(of: tall, at: middle)], feetCut: false, lens: lens).isGood, "\(lens) \(tall)")
            }
            let far = CourtCamera(distance: camera.distance + 6, aim: camera.aim, lens: lens)
            let check = FramingCheck(heights: [far.share(of: 1.7, at: middle)], feetCut: false, lens: lens)
            XCTAssertFalse(check.isGood)
            XCTAssertTrue(check.message.contains("gần hơn"))
        }
        // The same picture is fine at 0.5× and too far away at 1×.
        XCTAssertTrue(FramingCheck(heights: [0.16], feetCut: false, lens: .ultraWide).isGood)
        XCTAssertFalse(FramingCheck(heights: [0.16], feetCut: false, lens: .wide).isGood)
        XCTAssertFalse(FramingCheck(heights: [0.5], feetCut: true, lens: .wide).isGood)
        XCTAssertFalse(FramingCheck(heights: [], feetCut: false, lens: .wide).isGood)
    }

    // MARK: Before Start

    func testStartSaysWhatIsMissing() {
        var state = SetupState(watch: WatchLine("Đã kết nối với Watch", .good))
        XCTAssertEqual(state.blocker, .step(.people))
        state.hasConsent = true
        XCTAssertNil(state.blocker, "lines and Watch may come later")
        state.safety = .warn("Pin còn 12%.")
        XCTAssertNil(state.blocker)
        state.isLandscape = false
        XCTAssertEqual(state.blocker, .turn)
        state.safety = .pause(.heat)
        XCTAssertEqual(state.blocker, .unsafe("iPhone quá nóng"))
        state.isCameraReady = false
        XCTAssertEqual(state.blocker, .camera)
    }

    func testEveryStepShowsItsState() {
        var state = SetupState(watch: WatchLine("Đã kết nối với Watch", .good))
        XCTAssertEqual(SetupStep.allCases.map(state.readiness), [nil, nil, .good, nil])
        XCTAssertTrue(state.summary(.place).contains("6 m"))
        XCTAssertEqual(state.summary(.lines), "Để sau, trên video ở nhà")
        state.lens = .wide
        XCTAssertTrue(state.summary(.place).contains("7 m"))
        state.lines = LinesFit(points: 9, error: 0.04)
        state.watchAdvice = ["đổi tay"]
        state.hasConsent = true
        state.drill = "Giao bóng"
        XCTAssertEqual(SetupStep.allCases.map(state.readiness), [nil, .good, .warning, .good])
        XCTAssertEqual(state.summary(.lines), "Tốt · lệch 4 cm")
        XCTAssertEqual(state.summary(.people), "Giao bóng")
    }

    func testLinesThatDoNotFitAreNotCalledGood() {
        XCTAssertEqual(LinesFit(points: 9, error: 0.3).text, "Tạm · lệch 30 cm")
        XCTAssertEqual(LinesFit(points: 9, error: 0.3).readiness, .warning)
        XCTAssertEqual(LinesFit(points: 9, error: 0.8).text, "Chưa đạt · lệch 80 cm")
        XCTAssertEqual(LinesFit(points: 9, error: 0.8).readiness, .error)
    }

    func testRecentDrillsAreOfferedOnce() {
        XCTAssertEqual(SetupState.recentDrills(["Giao bóng", nil, "Trái tay", "Giao bóng", ""]), ["Giao bóng", "Trái tay"])
        XCTAssertEqual(SetupState.recentDrills((0..<20).map { "Bài \($0)" }).count, 6)
    }

    func testTheWatchInWords() {
        let status = WatchStatus(sessionID: "", state: .ready, sampleCount: 0, rateHz: 0, battery: 0.82, queued: 0, problem: "")
        XCTAssertEqual(WatchLine(availability: .reachable, status: status).detail, "Pin 82%")
        XCTAssertEqual(WatchLine(availability: .reachable, status: nil).readiness, .good)
        XCTAssertEqual(WatchLine(availability: .unreachable, status: nil).readiness, .warning)
        XCTAssertEqual(WatchLine(availability: .notPaired, status: status).readiness, .warning, "an old status of another Watch")
    }

    // MARK: Seen from the court

    func testTheScreenTurnsRedWithTheAlarm() {
        func signal(_ watch: WatchVerdict, pause: CameraPause? = nil, hasRecorded: Bool = false, isMissing: Bool = false) -> CourtSignal {
            CourtSignal(pause: pause, watch: watch, hasRecorded: hasRecorded, isMissing: isMissing)
        }
        XCTAssertEqual(signal(.recording).tone, .fine)
        XCTAssertEqual(signal(.separate("b")).tone, .fine)
        XCTAssertEqual(signal(.lost).tone, .doubt)
        // The first seconds, while the Watch is being called.
        XCTAssertEqual(signal(.notRecording("Đang gọi")).tone, .waiting)
        XCTAssertEqual(signal(.notRecording("Đang gọi")).problems.map(\.words), ["WATCH CHƯA GHI"])
        XCTAssertEqual(signal(.notRecording("hỏng"), isMissing: true).tone, .alarm)
        XCTAssertEqual(signal(.notRecording("hỏng"), hasRecorded: true, isMissing: true).problems.map(\.words), ["WATCH ĐÃ NGỪNG GHI"])
        let both = signal(.lost, pause: .heat)
        XCTAssertEqual(both.tone, .alarm)
        XCTAssertEqual(both.problems.count, 2)
        XCTAssertTrue(both.problems[0].text.contains("quá nóng"))
    }

    func testClapsAreAskedForOnlyAtFirst() {
        var state = RecordingState(watch: .recording)
        let now = Date()
        XCTAssertFalse(state.asksForClaps(at: now))
        state.watchSince = now
        XCTAssertTrue(state.asksForClaps(at: now.addingTimeInterval(30)))
        XCTAssertFalse(state.asksForClaps(at: now.addingTimeInterval(61)))
    }

    // MARK: After Stop

    func testStepsAfterStop() {
        func progress(_ state: FinishedState) -> [FinishedState.Progress] { state.steps.map(\.progress) }
        var state = FinishedState(seconds: 2880, analysis: .waitingForWatch(received: 3, total: 12))
        XCTAssertEqual(state.title, "Đã lưu 48 phút")
        XCTAssertEqual(progress(state), [.done, .active, .waiting])
        XCTAssertEqual(state.steps[1].detail, "Đã gửi 3/12")
        state.analysis = .running(.detect, 0.4)
        XCTAssertEqual(progress(state), [.done, .done, .active])
        state.analysis = .done
        XCTAssertEqual(progress(state), [.done, .done, .done])
        XCTAssertEqual(progress(FinishedState(hasFilmed: false)), [.failed, .waiting, .waiting])
    }
}
