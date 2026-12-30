import Foundation
import XCTest
@testable import TennisCore

/// Against the numpy version that was measured on real pictures; its answers are in `fixtures/court-lines.json`.
final class CourtLineTests: XCTestCase {
    private struct Fixture: Decodable {
        struct Picture: Decodable {
            struct Expected: Decodable { let answer: String; let sure: Bool; let fit, own, skew, height: Double?; let result: [Double]? }
            let name: String
            let width, height: Int
            let focal: Double
            let picture: PaintedCourt
            let picture_sum: Int
            let start: [Double]
            let expected: Expected
        }
        struct Parts: Decodable {
            struct Project: Decodable { let h: [Double]; let court, picture: [Point2] }
            struct Contrast: Decodable { let point, normal, tangent: Point2; let paint_px, reach, step: Double; let values: [Double] }
            struct Camera: Decodable { let h: [Double]; let focal: Double; let place: [Double] }
            struct Points: Decodable { let h: [Double]; let per_line: [Int]; let first_point, first_normal: Point2; let first_paint_px: Double }
            struct Shift: Decodable { let from, to: [Double]; let expected_m: Double }
            let project: [Project]
            let contrast: Contrast
            let camera: Camera
            let points: Points
            let shift: Shift
        }
        let pictures: [Picture]
        let parts: Parts
    }

    private let size = SIMD2(1280.0, 720)

    private func drawing(_ rows: [Double]) -> CourtDrawing { CourtDrawing(Matrix3(rows: rows)) }

    private func assertClose(_ value: [Double], _ expected: [Double], _ accuracy: Double = 1e-6, _ message: String = "", line: UInt = #line) {
        XCTAssertEqual(value.count, expected.count, message, line: line)
        for (a, b) in zip(value, expected) { XCTAssertEqual(a, b, accuracy: accuracy, message, line: line) }
    }

    func testPartsMatchTheReference() throws {
        let parts = try Fixtures.load(Fixture.self, "court-lines.json").parts
        for item in parts.project {
            for (court, picture) in zip(item.court, item.picture) {
                let place = drawing(item.h).project([court.x, court.y]).place
                assertClose([place.x, place.y], [picture.x, picture.y])
            }
        }

        let points = PaintedLines.points(on: drawing(parts.points.h), size: size)
        let first = try XCTUnwrap(points.first)
        XCTAssertEqual(PaintedLines.all.indices.map { line in points.filter { $0.line == line }.count }, parts.points.per_line)
        assertClose([first.place.x, first.place.y, first.normal.x, first.normal.y, first.paint],
                    [parts.points.first_point.x, parts.points.first_point.y, parts.points.first_normal.x, parts.points.first_normal.y,
                     parts.points.first_paint_px])

        let camera = CourtCamera.behind(drawing(parts.camera.h), focal: parts.camera.focal, size: size)
        XCTAssertEqual(camera.skew, 0, accuracy: 1e-12)
        assertClose([camera.camera.focal, camera.camera.place.x, camera.camera.place.y, camera.camera.place.z],
                    [parts.camera.focal] + parts.camera.place)

        let shift = try XCTUnwrap(drawing(parts.shift.from).shift(to: drawing(parts.shift.to), size: size))
        XCTAssertEqual(shift, parts.shift.expected_m, accuracy: 1e-6)
    }

    func testAStripeStandsOutWhereItLies() throws {
        let given = try Fixtures.load(Fixture.self, "court-lines.json").parts.contrast
        let pixels = (0..<40).flatMap { y in (0..<60).map { x in UInt8(100 + x + ((19...21).contains(y) ? 80 : 0)) } }
        let picture = try XCTUnwrap(GrayPicture(width: 60, height: 40, pixels: pixels))
        let point = LinePoint(place: [given.point.x, given.point.y], normal: [given.normal.x, given.normal.y],
                              tangent: [given.tangent.x, given.tangent.y], paint: given.paint_px, line: 0, court: .zero)
        assertClose(StripeTable(picture, [point], reach: given.reach, step: given.step).values, given.values)
    }

    func testPicturesGetTheAnswerOfTheReference() throws {
        let cases = try Fixtures.load(Fixture.self, "court-lines.json").pictures
        XCTAssertEqual(Set(cases.map(\.expected.answer)), ["fits", "moved", "unsure"])
        for item in cases {
            let picture = try XCTUnwrap(item.picture.picture(width: item.width, height: item.height))
            XCTAssertEqual(picture.pixels.reduce(0) { $0 + Int($1) }, item.picture_sum, item.name)
            let finder = CourtLineFinder(picture: picture, focal: item.focal), start = drawing(item.start)
            let found = try XCTUnwrap(finder.pull(start), item.name)
            XCTAssertEqual(found.judgement.isSure, item.expected.sure, item.name)
            XCTAssertEqual("\(finder.check(start, against: found))", item.expected.answer, item.name)
            // A picture that is not sure has no one right drawing to compare.
            if item.expected.sure, let result = item.expected.result {
                assertClose(found.drawing.matrix.rows, result, 1e-6, item.name)
                let (got, want) = (found.judgement, item.expected)
                assertClose([got.fit, got.own, got.skew, got.height], [want.fit, want.own, want.skew, want.height].compactMap { $0 }, 1e-6, item.name)
            }
        }
    }

    /// The app names left and right as the player sees them, the reverse of the fixture.
    func testRoughLinesOfTheAppLandOnThePaint() throws {
        let item = try XCTUnwrap(Fixtures.load(Fixture.self, "court-lines.json").pictures.first { $0.name == "net_clean_knocked" })
        let finder = CourtLineFinder(picture: try XCTUnwrap(item.picture.picture(width: item.width, height: item.height)), focal: item.focal)
        let otherSide = Matrix3(x: [1, 0, 0], y: [0, -1, 0], z: [0, Court.width, 1])
        func lines(_ rows: [Double]) throws -> Homography { try XCTUnwrap(CourtDrawing(Matrix3(rows: rows) * otherSide).lines) }

        let taps = try lines(item.start), painted = try lines(item.picture.h)
        let snapped = try XCTUnwrap(finder.snap(taps))
        for name in ["near_base_center", "near_base_right_doubles", "near_service_center"] {
            let place = try XCTUnwrap(Court.position(named: name))
            XCTAssertLessThan(snapped.toImage(place).distance(to: painted.toImage(place)), 1, name)
        }
        XCTAssertEqual(finder.check(snapped), .fits)
    }

    func testAPictureNeedsAllItsPixels() {
        XCTAssertNil(GrayPicture(width: 60, height: 40, pixels: [0]))
    }
}
