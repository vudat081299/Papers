import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class CalibrationTests: XCTestCase {
    private let camera = SessionFixture.camera()

    private func taps() -> [CalibrationPoint] {
        Court.points.map { point in
            let image = camera.toImage(point.position)
            return CalibrationPoint(name: point.name, px: image.x, py: image.y)
        }
    }

    private func record(_ points: [CalibrationPoint], _ place: CameraPlace = .corner) throws -> CalibrationRecord {
        CalibrationSolver.record(points, try XCTUnwrap(CalibrationSolver.fit(points)), width: 1920, height: 1080, validFrom: 0, place: place)
    }

    // MARK: From the net

    /// Every crossing on a picture from beside the left post. `height`: of the phone.
    private func fromTheNet(height: Double) throws -> CalibrationRecord {
        let camera = CourtCamera(eye: CourtGuide.atNet.eye, height: height, aim: CourtGuide.atNet.aim, lens: .wide)
        let points = try CameraPlace.handles.map { name in
            let image = try XCTUnwrap(camera.image(of: XCTUnwrap(Court.position(named: name))))
            return CalibrationPoint(name: name, px: image.x * 1920, py: image.y * 1080)
        }
        return try record(points, .net)
    }

    func testTheOwnHalfIsEnough() throws {
        let record = try fromTheNet(height: 2)
        XCTAssertEqual(record.points.count, 4)
        XCTAssertFalse(record.fitsFarHalf)
        let map = try XCTUnwrap(Homography(m: record.homography))
        let player = Point2(x: -1.5, y: 3)
        XCTAssertEqual(map.toCourt(map.toImage(player)).distance(to: player), 0, accuracy: 1e-6)
        XCTAssertFalse(map.isInFront(court: Point2(x: 20, y: 5)), "the other half is behind the phone")
        XCTAssertNil(PictureFocus.landing(isPlayerFar: false, seenBy: record))
    }

    func testLeftIsLeftInThePicture() throws {
        let camera = CourtGuide.atNet
        func x(_ name: String) throws -> Double { try XCTUnwrap(camera.image(of: XCTUnwrap(Court.position(named: name)))).x }
        XCTAssertLessThan(try x("near_base_right_doubles"), try x("near_base_left_doubles"))
        XCTAssertEqual(CourtNames.title("near_base_right_doubles", from: .net), "Vạch cuối phía bạn đứng, biên đôi bên trái")
        XCTAssertEqual(CourtNames.title("near_base_right_doubles"), "Vạch cuối gần máy, biên đôi bên phải")
        XCTAssertEqual(CourtNames.title("near_base_center", from: .net), "Vạch cuối phía bạn đứng, dấu ngắn ở giữa")
    }

    func testALowPhoneIsWarnedOf() throws {
        func level(_ height: Double) throws -> StandingAccuracy.Level? {
            try StandingAccuracy(fromTheNet(height: height))?.level
        }
        XCTAssertEqual(try level(1.07), .poor, "clamped to the post")
        XCTAssertEqual(try level(2), .coarse)
        XCTAssertEqual(try level(3), .fine)
        let corner = try record(taps())
        XCTAssertEqual(StandingAccuracy(corner)?.level, .fine)
        let low = try LinesFit(fromTheNet(height: 1.07))
        XCTAssertEqual(low.readiness, .warning)
        XCTAssertEqual(low.agreement, .good, "the lines fit, only the phone stands low")
        XCTAssertEqual(low.summary, "Đã có vạch, nhưng máy thấp")
        XCTAssertTrue(low.concern?.title.hasPrefix("Máy thấp") == true)
        XCTAssertNil(LinesFit(corner).concern)
    }

    func testAnOldFileComesFromBehindACorner() throws {
        let old = #"{"valid_from":0,"image_width":1920,"image_height":1080,"points":[],"homography":[1,0,0,0,1,0,0,0,1],"rms_m":0}"#
        XCTAssertEqual(try JSONDecoder().decode(CalibrationRecord.self, from: Data(old.utf8)).cameraPlace, .corner)
    }

    func testTheGuideAtTheNet() {
        for corner in CourtGuide.Corner.allCases { XCTAssertEqual(CourtGuide.lines(place: .net, corner: corner, lens: .wide).count, 4) }
        for name in CameraPlace.handles { XCTAssertTrue(CourtGuide.atNet.sees(Court.position(named: name)!), name) }
        for y in [0, Court.width] { XCTAssertTrue(CourtGuide.atNet.sees(Point2(x: -2, y: y))) }
        XCTAssertGreaterThan(CourtGuide.leastShare(.wide, .net), 0.1)
        XCTAssertLessThan(CourtGuide.leastShare(.wide, .net), CourtGuide.leastShare(.wide))
    }

    func testVisibleCells() {
        let cells = CalibrationSolver.visibleCells(camera, width: 1920, height: 1080)
        XCTAssertTrue(cells.contains(Point2(x: 11.5, y: 5.5)))
        XCTAssertFalse(cells.contains(Point2(x: -4.5, y: 12.5)))
    }

    func testGuideShowsTheWholeCourtForBothCorners() {
        for corner in CourtGuide.Corner.allCases { XCTAssertEqual(CourtGuide.lines(corner: corner, lens: .wide).count, 5) }
    }

    func testEveryCrossingHasAVietnameseName() {
        for point in Court.points { XCTAssertNotEqual(CourtNames.title(point.name), point.name) }
    }
}
