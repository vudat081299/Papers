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
        XCTAssertNil(state.blocker, "lines, Watch and drill may come later")
        XCTAssertNil(state.readiness(.drill))
        XCTAssertEqual(state.summary(.drill), "Không bắt buộc")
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
        state.drill = "Giao bóng"
        XCTAssertEqual(SetupStep.allCases.map(state.readiness), [nil, .good, .warning, .good])
        XCTAssertEqual(state.summary(.lines), "Tốt · lệch 4 cm")
        XCTAssertEqual(state.summary(.drill), "Giao bóng")
    }

    func testTheWatchTellsWhatIsWrong() {
        var status = WatchStatus(sessionID: "s", state: .recording, sampleCount: 9, rateHz: 80, battery: 0.18, queued: 0)
        XCTAssertEqual(WatchTroubles(status).items, [])
        (status.troubles, status.gaps) = ([.batteryLow, .slowSamples, .gaps], WatchGaps(count: 2, seconds: 3.4))
        let troubles = WatchTroubles(status)
        XCTAssertEqual(troubles.items.map(\.title), ["Watch còn 18% pin", "Watch đo thiếu, 80 trên 100 mẫu/giây", "Watch có 2 đoạn không đo được, tổng 3,4 giây"])
        XCTAssertEqual(troubles.advice.count, 3)
        XCTAssertEqual(FilmingState(watchTroubles: troubles).watchTroubles.urgent, "Watch còn 18% pin")
        XCTAssertNil(WatchTroubles(nil).urgent)
        status.troubles = [.gaps]
        let hint = WatchTroubles(status, isOnWrongWrist: true)
        XCTAssertEqual(hint.items.count, 2)
        XCTAssertNil(hint.urgent, "what can wait does not speak up")
    }

    func testReadyMeansTheWatchToo() {
        var state = SetupState(watch: WatchLine("Đã kết nối với Watch", .good))
        XCTAssertEqual(state.title, "Sẵn sàng")
        state.watch = WatchLine(availability: .unreachable, status: nil)
        XCTAssertNil(state.blocker)
        XCTAssertEqual(state.title, "Chuẩn bị quay")
    }

    func testFilmingWithoutAWatchAsksForNone() {
        var state = SetupState(watch: WatchLine(availability: .notPaired, status: nil), hasWatch: false, withoutWatch: true)
        XCTAssertEqual(state.title, "Sẵn sàng")
        XCTAssertEqual(state.readiness(.watch), .info)
        XCTAssertEqual(state.summary(.watch), "Quay không cần Watch")
        state.lacksWatchApp = true
        XCTAssertEqual(state.summary(.watch), "Watch chưa cài app, buổi này sẽ không có từng cú")
        XCTAssertFalse(state.leavesTrial)
        XCTAssertNotNil(state.savingWarning)
        XCTAssertNil(SetupState(watch: WatchLine("Đã kết nối với Watch", .good)).savingWarning, "the swings help the sound")
        state.trialID = "t"
        XCTAssertTrue(state.leavesTrial)
        XCTAssertTrue(SetupState(watch: WatchLine(availability: .unreachable, status: nil)).offersNoWatch)
        XCTAssertFalse(SetupState(watch: WatchLine("Đã kết nối với Watch", .good)).offersNoWatch)

        var filming = FilmingState(startedAt: now, watch: nil)
        filming.isWatchMissing = true
        XCTAssertEqual(filming.scene(at: now.addingTimeInterval(30)), .filming(nil, nil), "no alarm and no claps")
        XCTAssertFalse(filming.canCallWatch)
        filming.pause = .call
        XCTAssertEqual(filming.scene(at: now).loud?.problems.map(\.title), ["Camera đang dừng"])

        let finished = FinishedState(hasWatch: false, analysis: .queued)
        XCTAssertEqual(finished.steps.map(\.title), ["Video", "Phân tích"])
        XCTAssertFalse(finished.waitsForWatch)
    }

    func testTheQuestionOfStopSaysWhatStopsAndWhatABreakNeeds() {
        var state = FilmingState(startedAt: now, watch: .recording)
        state.canPause = true
        XCTAssertTrue(state.stopText.hasPrefix("Dừng cả iPhone và Watch. Nghỉ một lúc thì bấm Tạm dừng."))
        XCTAssertTrue(state.stopText.contains("vỗ tay"))
        state.pause = .heat
        XCTAssertFalse(state.stopText.contains("vỗ tay"), "the camera cannot hear it")
        (state.watch, state.pause, state.canPause) = (nil, .player, false)
        XCTAssertEqual(state.stopText, "Buổi này sẽ kết thúc.")
    }

    func testTheScreenSaysHowMuchIsKept() {
        var state = FilmingState(startedAt: now, watch: .recording)
        XCTAssertNil(state.kept(at: now.addingTimeInterval(60)))
        state.keptSeconds = 12 * 60
        XCTAssertEqual(state.kept(at: now.addingTimeInterval(31 * 60)), "Đủ hình 12 phút")
        XCTAssertEqual(state.kept(at: now.addingTimeInterval(11 * 60)), "Đủ hình 11 phút", "never more than was filmed")
    }

    func testTheRemarkOverThePicture() {
        var state = SetupState(watch: WatchLine("Đã kết nối với Watch", .good))
        XCTAssertEqual(state.pictureNote(hasGuide: true), "Xoay máy cho vạch sân trùng khung đứt nét")
        XCTAssertNil(state.pictureNote(hasGuide: false))
        state.framing = FramingCheck(heights: [0.3], feetCut: false, lens: .ultraWide)
        XCTAssertEqual(state.pictureNote(hasGuide: true), "Thấy đủ người chơi")
        state.lines = LinesFit(points: 9, error: 0.04)
        XCTAssertEqual(state.pictureNote(hasGuide: true), "Thấy đủ người, vạch sân đã khớp")
        state.isLandscape = false
        XCTAssertNil(state.pictureNote(hasGuide: true))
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
        XCTAssertEqual(signal(.notRecording("Đang gọi")).problems.map(\.title), ["Watch chưa ghi"])
        XCTAssertEqual(signal(.notRecording("hỏng"), isMissing: true).tone, .alarm)
        XCTAssertEqual(signal(.notRecording("hỏng"), hasRecorded: true, isMissing: true).problems.map(\.title), ["Watch đã ngừng ghi"])
        let both = signal(.lost, pause: .heat)
        XCTAssertEqual(both.tone, .alarm)
        XCTAssertEqual(both.problems.count, 2)
        XCTAssertTrue(both.problems[0].text.contains("quá nóng"))
    }

    private let now = Date(timeIntervalSince1970: 1_000_000)
    private let turn = TrialTurn(cue: BlockCue(id: "a-3", number: 3, total: 16, title: "Cách mới", way: "sâu", strokes: 10, isRunning: false), next: "Cách cũ")

    func testClapsAreAskedForOnlyAtFirst() {
        var state = FilmingState(watch: .recording)
        XCTAssertEqual(state.scene(at: now), .filming(nil, nil))
        state.watchSince = now
        XCTAssertEqual(state.scene(at: now.addingTimeInterval(30)), .filming(.clap, nil))
        XCTAssertEqual(state.scene(at: now.addingTimeInterval(61)), .filming(nil, nil))
        state.turn = turn
        XCTAssertEqual(state.scene(at: now.addingTimeInterval(61)), .filming(nil, turn))
    }

    func testTheSceneClaimsNothingTheWatchDidNotSay() {
        var state = FilmingState(watch: .notRecording("Đang gọi Watch…"))
        state.turn = turn
        guard case .filming(.waitForWatch, turn) = state.scene(at: now) else { return XCTFail("called a moment ago") }
        state.isWatchMissing = true
        guard case .alarm = state.scene(at: now) else { return XCTFail("the Watch does not record") }
        XCTAssertNil(state.scene(at: now).turn, "the alarm comes first")
        state.watch = .lost
        guard case .doubt = state.scene(at: now) else { return XCTFail("nobody knows") }
        state.stage = .finishing
        XCTAssertEqual(state.scene(at: now), .busy("Đang đóng file video…"))
    }

    func testBelowTheAlarmStandsWhatStillWorks() {
        var state = FilmingState(startedAt: now, watch: .notRecording("hỏng"))
        let later = now.addingTimeInterval(14)
        XCTAssertEqual(state.stillFilming(at: later), "iPhone vẫn quay, 0:14. Có Watch thì mới tìm được từng cú.")
        state.watch = .lost
        XCTAssertEqual(state.stillFilming(at: later), "iPhone vẫn quay, 0:14.")
        state.pause = .heat
        XCTAssertNil(state.stillFilming(at: later), "the camera stands still")
    }

    func testOnlyTheStorageSaysHowLongTheFilmCanBe() {
        var state = FilmingState(watch: .recording)
        XCTAssertNil(state.supply)
        state.battery = 0.74
        XCTAssertEqual(state.supply, "Pin 74%")
        state.minutesLeft = 190
        XCTAssertEqual(state.supply, "Pin 74%, đủ chỗ 3 giờ 10 phút")
        state.battery = nil
        state.droppedFrames = 3
        XCTAssertEqual(state.supply, "Đủ chỗ 3 giờ 10 phút, rớt 3 hình")
    }

    // MARK: Where the picture stands

    func testThePictureKeepsItsShapeAndLeavesRoomForTheWords() {
        let phones = [PicturePlace(safe: CGRect(x: 59, y: 0, width: 734, height: 372), display: CGSize(width: 852, height: 393)),
                      PicturePlace(safe: CGRect(x: 0, y: 0, width: 667, height: 375), display: CGSize(width: 667, height: 375))]
        for place in phones {
            for picture in [place.beside(), place.behind(), place.above()] {
                XCTAssertEqual(picture.width / picture.height, 16 / 9, accuracy: 0.001)
            }
            XCTAssertGreaterThanOrEqual(place.beside().minX, max(place.safe.minX, PicturePlace.edge))
            XCTAssertLessThanOrEqual(place.beside().maxX + place.panelWidth, place.safe.maxX)
            XCTAssertGreaterThan(place.beside().width, place.panelWidth)
            XCTAssertTrue(place.behind().contains(CGRect(origin: .zero, size: place.display)), "no black at the edges")
        }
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

    func testATrialSaysWhatIsLeftAndNeverHowItGoes() {
        XCTAssertNil(PlayedTrial(id: "a", name: "Đánh sâu", played: 0, left: 12).text)
        XCTAssertTrue(PlayedTrial(id: "a", name: "Đánh sâu", played: 4, left: 8).text!.contains("Còn 8 lượt"))
        XCTAssertTrue(PlayedTrial(id: "a", name: "Đánh sâu", played: 4, left: 0).text!.contains("đủ lượt"))
    }
}
