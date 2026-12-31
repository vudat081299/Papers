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

    /// A camera blends paint and ground within a pixel. Without this a far line, thinner than a pixel, falls into pieces.
    private static let parts = [Point2(x: -0.33, y: -0.33), Point2(x: 0.33, y: -0.33), Point2(x: -0.33, y: 0.33), Point2(x: 0.33, y: 0.33)]

    private func place(_ court: Point2, _ camera: CourtCamera? = nil) -> Point2? { (camera ?? self.camera).image(of: court).map { Point2(x: $0.x * width, y: $0.y * height) } }

    private func finders(paint: UInt8 = 210, _ camera: CourtCamera? = nil, lenses: [CameraLens] = [.wide]) throws -> [CourtLineFinder] {
        let corners = [Point2(x: 0, y: 0), Point2(x: 0, y: 10), Point2(x: 6, y: 0), Point2(x: 6, y: 10)]
        let view = try XCTUnwrap(Homography.fit(image: corners.compactMap { place($0, camera) }, court: corners))
        var pixels = [UInt8](repeating: 110, count: Int(width * height))
        for y in 0..<Int(height) {
            for x in 0..<Int(width) {
                let hits = Self.parts.count { part in
                    let image = Point2(x: Double(x) + part.x, y: Double(y) + part.y)
                    return view.isBelowHorizon(image: image) && isPainted(view.toCourt(image))
                }
                pixels[y * Int(width) + x] += UInt8(hits * (Int(paint) - 110) / Self.parts.count)
            }
        }
        let picture = try XCTUnwrap(GrayPicture(width: Int(width), height: Int(height), pixels: pixels))
        return lenses.map { CourtLineFinder(picture: picture, focal: $0.focal(width: width)) }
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
    private func dragged(_ finders: [CourtLineFinder], _ camera: CourtCamera? = nil, at place: CameraPlace = .net, off: Double = 1) throws -> CalibrationModel {
        let model = CalibrationModel(width: width, height: height, stand: .init(place: place), finders: finders)
        for (index, name) in CameraPlace.handles.enumerated() {
            let point = try XCTUnwrap(Court.position(named: name).flatMap { self.place($0, camera) })
            model.move(name, x: point.x + off * (index.isMultiple(of: 2) ? 3 : -2), y: point.y + off * (index.isMultiple(of: 3) ? 2 : -2))
        }
        return model
    }

    private func worst(_ record: CalibrationRecord, _ camera: CourtCamera? = nil) -> Double {
        record.points.map { point in Court.position(named: point.name).flatMap { place($0, camera) }?.distance(to: Point2(x: point.px, y: point.py)) ?? 99 }.max() ?? 99
    }

    func testLinesArePulledAndCanBeGivenBack() async throws {
        let model = try dragged(finders()), own = model.handles
        let isDone = await model.finish()
        XCTAssertFalse(isDone, "the player looks first")
        XCTAssertEqual(model.stage, .pulled)
        XCTAssertTrue(model.canGoOn)
        let record = try XCTUnwrap(model.record(validFrom: 0))
        XCTAssertLessThan(worst(record), 1.5)
        XCTAssertEqual(record.points.map(\.name), CameraPlace.handles)
        XCTAssertEqual(record.snapped, true)
        XCTAssertEqual(model.fit?.text, "Tốt · app đã kéo vào vạch sơn")
        let isSeen = await model.finish()
        XCTAssertTrue(isSeen)

        model.goBack()
        XCTAssertEqual(model.handles, own)
        let isKept = await model.finish()
        XCTAssertTrue(isKept, "whoever goes back keeps their own lines")
        XCTAssertNil(try XCTUnwrap(model.record(validFrom: 0)).snapped)
    }

    func testWithoutClearPaintTheHandIsTaken() async throws {
        let model = try dragged(finders(paint: 112)), own = model.handles
        let isDone = await model.finish()
        XCTAssertTrue(isDone)
        XCTAssertEqual(try XCTUnwrap(model.record(validFrom: 0)).points, own)
    }

    /// Of a film nobody knows the lens, and at 0.5× most players mark their lines. Metres: a handle may slide along its line without harm.
    func testTheOtherLensIsPulledToo() async throws {
        let camera = CourtGuide.camera(.ultraWide)
        let model = try dragged(finders(camera, lenses: CameraLens.allCases), camera, at: .corner, off: 2)
        let isDone = await model.finish()
        XCTAssertFalse(isDone)
        let map = try XCTUnwrap(Homography(m: XCTUnwrap(model.record(validFrom: 0)).homography))
        for ground in StrikeZone.ground where camera.sees(ground) {
            XCTAssertLessThan(map.toCourt(try XCTUnwrap(place(ground, camera))).distance(to: ground), 0.1, "\(ground)")
        }
    }

    func testTheFocalLengthOfALens() { XCTAssertEqual(CameraLens.focal(angle: 90, width: 1920), 960, accuracy: 1e-9) }
}
