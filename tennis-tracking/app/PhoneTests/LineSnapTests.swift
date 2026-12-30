import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// The app pulls the dragged lines onto the paint, and the player has the last word.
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

    /// The four handles, each a few pixels off.
    private func dragged(_ finder: CourtLineFinder) throws -> CalibrationModel {
        let model = CalibrationModel(width: width, height: height, stand: .init(place: .net), finder: finder)
        for (index, name) in model.place.handles.enumerated() {
            let point = try XCTUnwrap(Court.position(named: name).flatMap(place))
            model.move(name, x: point.x + (index.isMultiple(of: 2) ? 3 : -2), y: point.y + (index.isMultiple(of: 3) ? 2 : -2))
        }
        return model
    }

    func testLinesArePulledAndCanBeGivenBack() async throws {
        let model = try dragged(finder()), own = model.handles
        XCTAssertNil(model.record(validFrom: 0), "four points test nothing")
        await model.goOn()
        XCTAssertEqual(model.stage, .pulled)
        XCTAssertTrue(model.isDone)
        let record = try XCTUnwrap(model.record(validFrom: 0))
        for point in record.points {
            XCTAssertLessThan(Court.position(named: point.name).flatMap(place)?.distance(to: Point2(x: point.px, y: point.py)) ?? 99, 1.5, point.name)
        }
        XCTAssertEqual(record.points.map(\.name), CameraPlace.net.handles)
        XCTAssertEqual(record.snapped, true)
        XCTAssertEqual(model.fit?.text, "Tốt · app đã kéo vào vạch sơn")

        model.goBack()
        XCTAssertEqual(model.handles, own)
        await model.goOn()
        XCTAssertEqual(model.stage, .crossings, "whoever goes back keeps their own corners")
    }

    func testWithoutClearPaintCrossingsAreAskedFor() async throws {
        let model = try dragged(finder(paint: 112))
        await model.goOn()
        XCTAssertEqual(model.stage, .crossings)
        XCTAssertNil(model.record(validFrom: 0))
        XCTAssertEqual(model.current, "near_service_center")
        for _ in 0..<2 { await model.goOn() }
        XCTAssertTrue(model.isDone)
        XCTAssertNil(try XCTUnwrap(model.record(validFrom: 0)).snapped)
    }

    func testTheFocalLengthOfALens() { XCTAssertEqual(CameraLens.focal(angle: 90, width: 1920), 960, accuracy: 1e-9) }
}
