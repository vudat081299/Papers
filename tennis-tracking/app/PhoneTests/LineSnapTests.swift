import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// The app pulls tapped lines onto the paint, and the player has the last word.
@MainActor
final class LineSnapTests: XCTestCase {
    private let (width, height) = (1280.0, 720.0)
    private let camera = CourtCamera(eye: Point2(x: Court.length / 2, y: -3), aim: Point2(x: 3, y: 5.6), lens: .wide)

    private func place(_ court: Point2) -> Point2? { camera.image(of: court).map { Point2(x: $0.x * width, y: $0.y * height) } }

    private func finder(paint: UInt8 = 210) throws -> CourtLineFinder {
        let corners = [Point2(x: 0, y: 0), Point2(x: 0, y: 10), Point2(x: 6, y: 0), Point2(x: 6, y: 10)]
        let view = try XCTUnwrap(Homography.fit(image: corners.compactMap(place), court: corners))
        var pixels = [UInt8](repeating: 110, count: Int(width * height))
        for y in 0..<Int(height) {
            for x in 0..<Int(width) {
                let image = Point2(x: Double(x), y: Double(y))
                guard view.isBelowHorizon(image: image) else { continue }
                if isPainted(view.toCourt(image)) { pixels[y * Int(width) + x] = paint }
            }
        }
        let picture = try XCTUnwrap(GrayPicture(width: Int(width), height: Int(height), pixels: pixels))
        return CourtLineFinder(picture: picture, focal: CameraLens.focal(angle: 68, width: width))
    }

    /// The rules measure the court to the outside of the paint. The last line is the net, which is not on the ground.
    private func isPainted(_ ground: Point2) -> Bool {
        func stripe(_ from: Double, _ to: Double, middle: Double) -> ClosedRange<Double> {
            from < to ? from...to : from < middle ? from...from + 0.05 : from > middle ? from - 0.05...from : from - 0.025...from + 0.025
        }
        return Court.lines.dropLast().contains { from, to in
            stripe(from.x, to.x, middle: Court.length / 2).contains(ground.x) && stripe(from.y, to.y, middle: Court.width / 2).contains(ground.y)
        }
    }

    /// Every crossing in the picture, tapped a few pixels off.
    private func tapped() -> CalibrationModel {
        let model = CalibrationModel(width: width, height: height, place: .net)
        for (index, name) in model.order.enumerated() {
            guard let point = Court.position(named: name).flatMap(place), (0...width).contains(point.x), (0...height).contains(point.y) else { continue }
            model.target = name
            model.place(x: point.x + (index.isMultiple(of: 2) ? 3 : -2), y: point.y + (index.isMultiple(of: 3) ? 2 : -2))
        }
        return model
    }

    private func error(_ model: CalibrationModel) -> Double {
        model.points.map { point in Court.position(named: point.name).flatMap(place)?.distance(to: Point2(x: point.px, y: point.py)) ?? 99 }.max() ?? 99
    }

    func testLinesArePulledOnceAndCanBeGivenBack() async throws {
        let model = tapped(), own = model.points, finder = try finder()
        XCTAssertTrue(model.isReady)
        let isPulled = await model.snap(with: finder)
        XCTAssertTrue(isPulled)
        XCTAssertLessThan(error(model), 1.5)
        XCTAssertTrue(model.isReady)
        XCTAssertEqual(model.fit?.text, "Tốt · app đã kéo vào vạch sơn")
        XCTAssertEqual(model.record(validFrom: 0)?.snapped, true)

        model.returnToTaps()
        XCTAssertEqual(model.points, own)
        XCTAssertNil(model.record(validFrom: 0)?.snapped)
        let isPulledAgain = await model.snap(with: finder)
        XCTAssertFalse(isPulledAgain, "whoever goes back keeps the taps")
    }

    func testACorrectedPointIsThePlayersOwn() async throws {
        let model = tapped(), finder = try finder()
        _ = await model.snap(with: finder)
        XCTAssertTrue(model.isSnapped)
        model.nudge(dx: 1, dy: 0)
        XCTAssertFalse(model.isSnapped)
        XCTAssertNil(model.record(validFrom: 0)?.snapped)
    }

    func testWithoutClearPaintTheTapsStay() async throws {
        let model = tapped(), own = model.points
        let isPulled = await model.snap(with: try finder(paint: 112))
        XCTAssertFalse(isPulled)
        XCTAssertEqual(model.points, own)
        XCTAssertTrue(model.isReady)
    }

    func testOldPointsNobodyCheckedAreNoStart() async throws {
        let model = CalibrationModel(width: width, height: height, place: .net, correcting: tapped().points)
        model.nudge(dx: 1, dy: 0)
        XCTAssertTrue(model.isReady)
        let isPulled = await model.snap(with: try finder())
        XCTAssertFalse(isPulled)
    }

    func testTheFocalLengthOfALens() { XCTAssertEqual(CameraLens.focal(angle: 90, width: 1920), 960, accuracy: 1e-9) }
}
