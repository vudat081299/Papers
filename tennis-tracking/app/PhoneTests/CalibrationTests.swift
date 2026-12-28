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

    private func taps(mirrored: Bool = false) -> [CalibrationPoint] {
        Court.points.map { point in
            let place = mirrored ? Point2(x: point.position.x, y: Court.width - point.position.y) : point.position
            let image = camera.toImage(place)
            return CalibrationPoint(name: point.name, px: image.x, py: image.y)
        }
    }

    func testNeedsTwoPointsOnTheNearBaseline() {
        let far = taps().filter { !$0.name.hasPrefix("near_base") }
        XCTAssertGreaterThanOrEqual(far.count, TennisConfig.calibrationMinPoints)
        XCTAssertFalse(CalibrationSolver.isReady(far, solution: CalibrationSolver.solve(far)))
        XCTAssertTrue(CalibrationSolver.isReady(taps(), solution: CalibrationSolver.solve(taps())))
        XCTAssertLessThan(CalibrationSolver.solve(taps())!.rmsM, 1e-6)
    }

    func testLeftAndRightSwapped() {
        let solution = CalibrationSolver.solve(taps(mirrored: true))!
        // The fit alone looks perfect, so only the camera side gives it away.
        XCTAssertLessThan(solution.rmsM, 1e-6)
        XCTAssertTrue(CalibrationSolver.isMirrored(taps(mirrored: true), solution: solution))
        XCTAssertFalse(CalibrationSolver.isReady(taps(mirrored: true), solution: solution))
        XCTAssertFalse(CalibrationSolver.isMirrored(taps(), solution: CalibrationSolver.solve(taps())!))
    }

    /// One crossing tapped a metre and a half off: the fit exists, but the player would be placed wrongly.
    @MainActor func testAWrongPointIsNotAccepted() {
        let model = CalibrationModel(width: 1920, height: 1080)
        for point in taps() where point.px > 0 && point.px < 1920 {
            model.target = point.name
            model.place(x: point.px, y: point.py)
        }
        XCTAssertTrue(model.isReady)
        let wrong = "near_service_center"
        model.target = wrong
        let image = camera.toImage(Point2(x: 5.485, y: 8.5))
        model.place(x: image.x, y: image.y)
        XCTAssertGreaterThan(model.solution?.rmsM ?? 0, TennisConfig.calibrationMaxRMS)
        XCTAssertFalse(model.isReady)
        XCTAssertNil(model.record(validFrom: 1))
        XCTAssertTrue(model.advice.contains("Chưa dùng được"))
    }

    func testVisibleCells() {
        let cells = CalibrationSolver.visibleCells(camera, width: 1920, height: 1080)
        XCTAssertTrue(cells.contains(Point2(x: 11.5, y: 5.5)))
        XCTAssertFalse(cells.contains(Point2(x: -4.5, y: 12.5)))
    }

    func testGuideShowsTheWholeCourtForBothCorners() {
        for corner in CourtGuide.Corner.allCases { XCTAssertEqual(CourtGuide.lines(corner: corner, lens: .wide).count, Court.lines.count) }
    }

    func testEveryCrossingHasAVietnameseName() {
        for point in Court.points { XCTAssertNotEqual(CourtNames.title(point.name), point.name) }
    }

    @MainActor func testModelAdvice() {
        let model = CalibrationModel(width: 1920, height: 1080)
        XCTAssertTrue(model.target.hasPrefix("near_base"))
        func tap(_ points: [CalibrationPoint]) {
            for point in points where point.px > 0 && point.px < 1920 {
                model.target = point.name
                model.place(x: point.px, y: point.py)
            }
        }
        tap(taps().filter { !$0.name.hasPrefix("near_base") })
        XCTAssertGreaterThanOrEqual(model.points.count, 8)
        XCTAssertFalse(model.isReady)
        XCTAssertNil(model.record(validFrom: 1))
        XCTAssertTrue(model.advice.contains("vạch cuối gần máy"))
        tap(taps())
        XCTAssertTrue(model.isReady)
        XCTAssertNotNil(model.record(validFrom: 1))
        model.removeAll()
        tap(taps(mirrored: true))
        XCTAssertFalse(model.isReady)
        XCTAssertTrue(model.advice.contains("đổi chỗ"))
    }
}
