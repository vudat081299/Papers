import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// Lines marked at another time, offered again.
final class OldLinesTests: XCTestCase {
    private let setup = RememberedLines.Setup(deviceID: "a", phoneModel: "iPhone16,1", place: .corner, lens: "wide", rotation: 0, imageWidth: 1920, imageHeight: 1080)

    private func remembered() -> RememberedLines { RememberedLines(record: SessionFixture.calibration(), setup: setup, lensPosition: 0.81, savedAt: 1_000) }

    func testOnlyTheSameSetupIsOffered() {
        XCTAssertTrue(remembered().fits(setup))
        let changes: [(inout RememberedLines.Setup) -> Void] = [
            { $0.deviceID = "b" }, { $0.phoneModel = nil }, { $0.place = .net }, { $0.lens = "ultraWide" }, { $0.rotation = 180 }, { $0.imageHeight = 720 },
        ]
        for change in changes {
            var other = setup
            change(&other)
            XCTAssertFalse(remembered().fits(other))
        }
    }

    @MainActor func testOneMarkingIsRememberedAndItsPictureCanBeForgotten() throws {
        let folder = SessionFixture.temporary()
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        var memory = CalibrationMemory(folder: folder)
        XCTAssertNil(memory.last)
        memory.save(remembered(), picture: Data([1, 2]))
        memory = CalibrationMemory(folder: folder)
        XCTAssertEqual(memory.last, remembered())
        XCTAssertEqual(memory.picture, Data([1, 2]))
        memory.save(remembered(), picture: nil)
        XCTAssertNil(memory.picture, "never the picture of another marking")
        memory.save(remembered(), picture: Data([3]))
        memory.forgetPicture()
        XCTAssertNil(CalibrationMemory(folder: folder).picture)
        XCTAssertNotNil(CalibrationMemory(folder: folder).last)
    }

    @MainActor func testDeletingASessionTakesThePictureAlong() async throws {
        let fixture = try SessionFixture()
        try await fixture.send()
        let support = SessionFixture.temporary()
        try FileManager.default.createDirectory(at: support, withIntermediateDirectories: true)
        let app = AppModel(repository: fixture.repository, support: support)
        app.lines.save(remembered(), picture: Data([1]))
        await app.delete(fixture.id)
        XCTAssertNil(app.lines.picture)
        XCTAssertNotNil(app.lines.last)
    }

    func testAPhoneSeenElsewhereGetsNoQuickAnswer() {
        func offer(_ verdict: CameraShift.Verdict, _ check: CourtLineFinder.Check) -> OldLines.Offer {
            OldLines(record: SessionFixture.calibration(), age: "hôm qua", verdict: verdict, check: check).offer
        }
        for check in [CourtLineFinder.Check.fits, .unsure] {
            XCTAssertEqual(offer(.still, check), .keepFirst)
            XCTAssertEqual(offer(.unsure, check), .keepFirst)
        }
        XCTAssertEqual(offer(.still, .moved), .correctFirst, "the player may still see that they fit")
        for check in [CourtLineFinder.Check.fits, .moved, .unsure] { XCTAssertEqual(offer(.moved, check), .correctOnly) }
    }

    // MARK: Correcting

    @MainActor func testCorrectingStartsFromTheOldDrawing() throws {
        let old = SessionFixture.calibration()
        let model = CalibrationModel(width: old.imageWidth, height: old.imageHeight, from: old)
        let map = try XCTUnwrap(Homography(m: old.homography))
        for handle in model.handles {
            let place = map.toImage(try XCTUnwrap(Court.position(named: handle.name)))
            XCTAssertEqual(place.distance(to: Point2(x: handle.px, y: handle.py)), 0, accuracy: 1e-6)
        }
        XCTAssertFalse(model.canGoOn, "untouched lines are the old ones")
        model.nudge(dx: 1, dy: 0)
        XCTAssertTrue(model.canGoOn)

        let elsewhere = CalibrationModel(width: 1920, height: 1080, stand: .init(place: .net), from: old)
        XCTAssertEqual(elsewhere.handles, CalibrationModel(width: 1920, height: 1080, stand: .init(place: .net)).handles, "the guide")
    }

    // MARK: In words

    func testHowLongAgo() {
        let now = Date(timeIntervalSince1970: 1_000_000)
        let ages: [Double] = [30, 1_200, 18_000, 216_000]
        let words = ages.map { Format.ago(now.addingTimeInterval(-$0), now: now) }
        XCTAssertEqual(words, ["vừa xong", "20 phút trước", "5 giờ trước", "2 ngày trước"])
        var state = SetupState(watch: WatchLine("", .good))
        state.oldLines = words[3]
        XCTAssertTrue(state.summary(.lines).contains("2 ngày trước"))
        XCTAssertNil(state.readiness(.lines), "an offer is not a marking")
        state.lines = LinesFit(points: 9, error: 0.1)
        XCTAssertFalse(state.summary(.lines).contains("vạch cũ"))
    }
}
