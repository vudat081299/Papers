import CoreGraphics
import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// Four dragged corners, and the crossings that test them. The player here always puts the asked crossing where it really is.
@MainActor
final class CornersTests: XCTestCase {
    private let (width, height) = (1920.0, 1080.0)
    /// Metres at the worst place in the picture. Simulated, half of the layouts the rule for crossings accepts are off by more than this in 5 of 100 cases.
    private static let passes = 0.7

    private func image(_ name: String, _ camera: CourtCamera) -> Point2? {
        Court.position(named: name).flatMap { camera.image(of: $0) }.map { Point2(x: $0.x * width, y: $0.y * height) }
    }

    private func isSeen(_ point: Point2) -> Bool { (0...width).contains(point.x) && (0...height).contains(point.y) }

    /// `mistakes`: the handle lies on another crossing. Every handle is five pixels off besides.
    private func dragged(_ camera: CourtCamera, _ place: CameraPlace = .corner, mistakes: [String: String] = [:]) throws -> CalibrationModel {
        let model = CalibrationModel(width: width, height: height, stand: .init(place: place, lens: camera.lens))
        for (index, name) in place.handles.enumerated() {
            let spot = try XCTUnwrap(image(mistakes[name] ?? name, camera)), turn = Double(index) * 2.1
            model.move(name, x: spot.x + 5 * cos(turn), y: spot.y + 5 * sin(turn))
        }
        return model
    }

    /// Answers until nothing is asked. Returns what was asked for.
    private func answer(_ model: CalibrationModel, _ camera: CourtCamera) async -> [String] {
        await model.goOn()
        var asked: [String] = []
        while let name = model.check?.asked?.name, asked.count < 40 {
            asked.append(name)
            if let spot = image(name, camera), isSeen(spot) {
                model.move(name, x: spot.x, y: spot.y)
                await model.goOn()
            } else {
                model.skip()
            }
        }
        XCTAssertLessThan(asked.count, 40, "it comes to an end")
        return asked
    }

    /// Metres, at the worst place in the picture where strokes are hit.
    private func error(_ record: CalibrationRecord, _ camera: CourtCamera) throws -> Double {
        let map = try XCTUnwrap(Homography(m: record.homography))
        return StrikeZone.ground.compactMap { ground in
            camera.sees(ground) ? camera.image(of: ground).map { map.toCourt(Point2(x: $0.x * width, y: $0.y * height)).distance(to: ground) } : nil
        }.max() ?? 0
    }

    func testTheGuideIsTheStart() throws {
        for place in CameraPlace.allCases {
            for corner in CourtGuide.Corner.allCases {
                let model = CalibrationModel(width: width, height: height, stand: .init(place: place, corner: corner))
                XCTAssertEqual(model.handles.count, 4)
                XCTAssertNotNil(model.drawing, "\(place) \(corner)")
                XCTAssertFalse(model.canGoOn, "nobody has looked at it yet")
            }
        }
    }

    func testFourMoreCrossingsAreEnough() async throws {
        let camera = CourtGuide.camera(.ultraWide)
        let model = try dragged(camera)
        let asked = await answer(model, camera)
        XCTAssertEqual(asked, ["near_service_left_singles", "near_service_center", "near_service_right_singles", "near_base_left_singles"])
        let record = try XCTUnwrap(model.record(validFrom: 2))
        XCTAssertEqual(record.points.count, 8)
        XCTAssertNil(record.snapped)
        XCTAssertLessThan(try error(record, camera), Self.passes)

        let net = try dragged(CourtGuide.atNet, .net)
        let askedAtNet = await answer(net, CourtGuide.atNet)
        XCTAssertEqual(askedAtNet.count, 2)
        XCTAssertTrue(net.isDone)
    }

    /// 4 m behind the corner the left end of the baseline lies on the black.
    func testACornerOutsideThePictureIsOnlyAGuess() async throws {
        let camera = CourtCamera(distance: 4, aim: Point2(x: 5, y: 5.5), lens: .wide), left = "near_base_left_doubles"
        XCTAssertFalse(isSeen(try XCTUnwrap(image(left, camera))))
        let model = try dragged(camera)
        let guess = try XCTUnwrap(model.point(left))
        model.move(left, x: guess.px - 60, y: guess.py + 40)
        _ = await answer(model, camera)
        let record = try XCTUnwrap(model.record(validFrom: 0), model.advice)
        XCTAssertFalse(record.points.contains { $0.name == left })
        XCTAssertLessThan(try error(record, camera), Self.passes)
    }

    func testTooFewCrossingsIsSaidAtOnce() async throws {
        let camera = CourtCamera(distance: 3, aim: Point2(x: 9, y: 5.5), lens: .wide)
        let model = try dragged(camera)
        await model.goOn()
        XCTAssertNil(model.current)
        XCTAssertFalse(model.canGoOn)
        XCTAssertTrue(model.advice.contains("quá ít sân"), model.advice)
        model.goBack()
        XCTAssertEqual(model.stage, .corners)
    }

    /// Singles for doubles sideline, or the service line for the baseline: four points fit perfectly all the same.
    func testAHandleOnTheWrongLineIsFound() async throws {
        let (nearLeft, nearRight, farLeft, farRight) = ("near_base_left_doubles", "near_base_right_doubles", "far_base_left_doubles", "far_base_right_doubles")
        let (nearLeftIn, nearRightIn) = ("near_base_left_singles", "near_base_right_singles")
        let (farLeftIn, farRightIn) = ("far_base_left_singles", "far_base_right_singles")
        let mixUps: [String: [String: String]] = [
            "all sidelines": [nearLeft: nearLeftIn, nearRight: nearRightIn, farLeft: farLeftIn, farRight: farRightIn],
            "near two": [nearLeft: nearLeftIn, nearRight: nearRightIn],
            "left side": [nearLeft: nearLeftIn, farLeft: farLeftIn],
            "one near": [nearLeft: nearLeftIn],
            "one far": [farRight: farRightIn],
            "far row": [farLeft: "far_service_left_singles", farRight: "far_service_right_singles"],
            "near row": [nearLeft: "near_service_left_singles", nearRight: "near_service_right_singles"],
        ]
        for camera in [CourtGuide.camera(.ultraWide), CourtGuide.camera(.wide)] {
            for (name, mistakes) in mixUps { try await accepts(camera, .corner, name, mistakes) }
        }
        let atNet: [String: [String: String]] = [
            "near two": [nearLeft: nearLeftIn, nearRight: nearRightIn], "one": [nearRight: nearRightIn], "other": [nearLeft: nearLeftIn],
            "service line": ["near_service_left_singles": "near_service_center"],
        ]
        for (name, mistakes) in atNet { try await accepts(CourtGuide.atNet, .net, name, mistakes) }
    }

    /// Lines come out, and none of the wrong corners is among their points.
    private func accepts(_ camera: CourtCamera, _ place: CameraPlace, _ name: String, _ mistakes: [String: String]) async throws {
        let model = try dragged(camera, place, mistakes: mistakes)
        let asked = await answer(model, camera)
        let what = "\(place) \(camera.lens) \(name), asked \(asked.count)"
        let record = try XCTUnwrap(model.record(validFrom: 0), what)
        for point in record.points {
            XCTAssertLessThan(image(point.name, camera)?.distance(to: Point2(x: point.px, y: point.py)) ?? 99, 8, "\(what), \(point.name)")
        }
        XCTAssertLessThan(try error(record, camera), Self.passes, what)
    }

    func testACourtTurnedOverIsRefused() throws {
        let model = try dragged(CourtGuide.camera(.ultraWide))
        let (left, right) = ("near_base_left_doubles", "near_base_right_doubles")
        let (a, b) = try (XCTUnwrap(model.point(left)), XCTUnwrap(model.point(right)))
        model.move(left, x: b.px, y: b.py)
        model.move(right, x: a.px, y: a.py)
        XCTAssertFalse(model.canGoOn, "crossed")
        XCTAssertTrue(model.advice.contains("lật"))
        let (c, d) = try (XCTUnwrap(model.point("far_base_left_doubles")), XCTUnwrap(model.point("far_base_right_doubles")))
        model.move(c.name, x: d.px, y: d.py)
        model.move(d.name, x: c.px, y: c.py)
        XCTAssertFalse(model.canGoOn, "mirrored")
        model.restart(at: .net)
        XCTAssertEqual(model.handles.map(\.name), CameraPlace.net.handles)
        XCTAssertNotNil(model.drawing)
    }

    // MARK: The board

    func testTheBoardMakesRoomForACornerOutside() {
        let size = CGSize(width: 480, height: 270)
        let inside = PictureBoard(size: size, width: width, height: height, handles: [CalibrationPoint(name: "a", px: 400, py: 700)])
        XCTAssertGreaterThan(inside.place(x: 0, y: 0).x, 20, "black on every side")
        XCTAssertLessThan(inside.place(x: width, y: height).y, 270)
        let point = inside.pixel(at: inside.place(x: 300, y: 200))
        XCTAssertEqual(point.distance(to: Point2(x: 300, y: 200)), 0, accuracy: 1e-9)

        let outside = CalibrationPoint(name: "a", px: -900, py: 1500)
        let wider = PictureBoard(size: size, width: width, height: height, handles: [outside])
        XCTAssertLessThan(wider.scale, inside.scale)
        XCTAssertTrue(CGRect(origin: .zero, size: size).contains(wider.place(x: outside.px, y: outside.py)))
        XCTAssertTrue(CGRect(origin: .zero, size: size).contains(wider.place(x: width, y: 0)))
        let lost = wider.pixel(at: CGPoint(x: -500, y: 900))
        XCTAssertTrue(CGRect(origin: .zero, size: size).contains(wider.place(x: lost.x, y: lost.y)), "a handle cannot leave the board")
    }
}
