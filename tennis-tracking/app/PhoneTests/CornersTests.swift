import CoreGraphics
import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// Four dragged ends of lines, and the two far corners for whoever wants them.
@MainActor
final class CornersTests: XCTestCase {
    private let (width, height) = (1920.0, 1080.0)
    private let far = CameraPlace.corner.moreHandles

    private func image(_ name: String, _ camera: CourtCamera) -> Point2? {
        Court.position(named: name).flatMap { camera.image(of: $0) }.map { Point2(x: $0.x * width, y: $0.y * height) }
    }

    /// Every handle lies `slip` pixels beside its place, each in another direction.
    private func dragged(_ camera: CourtCamera, _ place: CameraPlace = .corner, slip: Double, more: Bool = false) throws -> CalibrationModel {
        let model = CalibrationModel(width: width, height: height, stand: .init(place: place, lens: camera.lens))
        if more { model.toggleFarHalf() }
        for (index, name) in model.handles.map(\.name).enumerated() {
            let spot = try XCTUnwrap(image(name, camera)), turn = Double(index) * 2.1
            model.move(name, x: spot.x + slip * cos(turn), y: spot.y + slip * sin(turn))
        }
        return model
    }

    /// Metres, half of the places in the picture where strokes are hit are off by less.
    private func error(_ record: CalibrationRecord, _ camera: CourtCamera) throws -> Double {
        let map = try XCTUnwrap(Homography(m: record.homography))
        return Stats.median(StrikeZone.ground.compactMap { ground in
            camera.sees(ground) ? camera.image(of: ground).map { map.toCourt(Point2(x: $0.x * width, y: $0.y * height)).distance(to: ground) } : nil
        })
    }

    func testTheGuideIsTheStart() async throws {
        for place in CameraPlace.allCases {
            for corner in CourtGuide.Corner.allCases {
                let model = CalibrationModel(width: width, height: height, stand: .init(place: place, corner: corner))
                XCTAssertEqual(model.handles.map(\.name), CameraPlace.handles)
                XCTAssertNotNil(model.drawing, "\(place) \(corner)")
                XCTAssertFalse(model.canGoOn, "nobody has looked at it yet")
            }
        }
    }

    /// A finger is a few pixels off. That is taken as it is: no second question, whatever the picture holds.
    func testAFingerIsNeverSentBack() async throws {
        let middle = Court.width / 2
        let phones = [("behind the corner", CourtGuide.camera(.ultraWide)), ("1×", CourtGuide.camera(.wide)),
                      ("behind the middle", CourtCamera(eye: Point2(x: -6, y: middle), aim: Point2(x: 9, y: middle), lens: .ultraWide)),
                      ("close, most of the far half outside", CourtCamera(distance: 3, aim: Point2(x: 3, y: 5.5), lens: .wide)),
                      ("beside the court", CourtCamera(eye: Point2(x: 3, y: -4), aim: Point2(x: 3, y: middle), lens: .ultraWide))]
        for (name, camera) in phones {
            for slip in [0.0, 6, 25] {
                let model = try dragged(camera, slip: slip)
                XCTAssertTrue(model.canGoOn, "\(name), \(slip)")
                let isDone = await model.finish()
                XCTAssertTrue(isDone, "\(name), \(slip)")
                let record = try XCTUnwrap(model.record(validFrom: 2))
                XCTAssertEqual(record.points.count, 4)
                XCTAssertNil(record.snapped)
                XCTAssertFalse(record.fitsFarHalf)
                XCTAssertLessThan(try error(record, camera), slip == 0 ? 1e-6 : slip == 6 ? 0.45 : 2, "\(name), \(slip)")
            }
        }
        let net = try dragged(CourtGuide.atNet, .net, slip: 6)
        let isDone = await net.finish()
        XCTAssertTrue(isDone)
        XCTAssertFalse(net.offersFarHalf, "it is behind the phone")
    }

    func testTheOpponentsHalfIsAChoice() async throws {
        let camera = CourtGuide.camera(.ultraWide)
        let model = try dragged(camera, slip: 0)
        XCTAssertTrue(model.offersFarHalf)
        XCTAssertFalse(model.showsFarHalf)
        model.toggleFarHalf()
        XCTAssertEqual(model.handles.map(\.name), CameraPlace.handles + far)
        XCTAssertEqual(model.target, far[0])
        for name in far { XCTAssertLessThan(try XCTUnwrap(model.point(name)).point.distance(to: XCTUnwrap(image(name, camera))), 1e-6, "it starts where the near half puts it") }
        let whole = try dragged(camera, slip: 2, more: true)
        let record = try XCTUnwrap(whole.record(validFrom: 0))
        XCTAssertEqual(record.points.count, 6)
        XCTAssertTrue(record.fitsFarHalf)
        XCTAssertTrue(LinesFit(record).text.contains("lệch"))
        whole.toggleFarHalf()
        XCTAssertEqual(whole.handles.map(\.name), CameraPlace.handles)
        XCTAssertEqual(LinesFit(try XCTUnwrap(whole.record(validFrom: 0))).text, "Đã đánh dấu · bạn tự kéo")
    }

    func testOldLinesAreTheStart() async throws {
        let camera = CourtGuide.camera(.wide)
        let old = try XCTUnwrap(dragged(camera, slip: 0, more: true).record(validFrom: 0))
        let model = CalibrationModel(width: width, height: height, stand: .init(lens: .wide), from: old)
        XCTAssertEqual(model.handles.map(\.name), CameraPlace.handles)
        for handle in model.handles { XCTAssertLessThan(handle.point.distance(to: try XCTUnwrap(image(handle.name, camera))), 1e-3) }
    }

    func testACourtTurnedOverIsRefused() async throws {
        let model = try dragged(CourtGuide.camera(.ultraWide), slip: 0)
        func swap(_ one: String, _ other: String) throws {
            let (a, b) = try (XCTUnwrap(model.point(one)), XCTUnwrap(model.point(other)))
            model.move(one, x: b.px, y: b.py)
            model.move(other, x: a.px, y: a.py)
        }
        try swap("near_base_left_doubles", "near_base_right_doubles")
        XCTAssertFalse(model.canGoOn, "crossed")
        XCTAssertTrue(model.advice.contains("lật"))
        try swap("near_service_left_singles", "near_service_right_singles")
        XCTAssertFalse(model.canGoOn, "mirrored")
        model.restart(at: .net)
        XCTAssertNotNil(model.drawing)
    }

    func testOnlyTheMarkedHalfIsDrawn() async {
        XCTAssertEqual(Court.nearLines.flatMap { [$0.0.x, $0.1.x] }.max(), Court.length / 2)
        XCTAssertEqual(Court.nearLines.count, Court.lines.count - 2)
    }

    // MARK: The board

    func testTheBoardMakesRoomForACornerOutside() async {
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

private extension CalibrationPoint {
    var point: Point2 { Point2(x: px, y: py) }
}
