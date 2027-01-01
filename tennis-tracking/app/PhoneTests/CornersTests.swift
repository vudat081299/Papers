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

    private func image(_ name: String, _ camera: PlacedCamera) -> Point2? {
        Court.position(named: name).flatMap { camera.image(of: $0) }.map { Point2(x: $0.x * width, y: $0.y * height) }
    }

    /// Every handle lies `slip` pixels beside its place, each in another direction.
    private func dragged(_ camera: PlacedCamera, _ place: CameraPlace = .corner, slip: Double, more: Bool = false) throws -> CalibrationModel {
        let model = CalibrationModel(width: width, height: height, stand: .init(place, .left, camera.lens))
        if more { model.toggleFarHalf() }
        for (index, name) in model.handles.map(\.name).enumerated() {
            let spot = try XCTUnwrap(image(name, camera)), turn = Double(index) * 2.1
            model.move(name, x: spot.x + slip * cos(turn), y: spot.y + slip * sin(turn))
        }
        return model
    }

    /// Metres, half of the places in the picture where strokes are hit are off by less.
    private func error(_ record: CalibrationRecord, _ camera: PlacedCamera) throws -> Double {
        let map = try XCTUnwrap(Homography(m: record.homography))
        return Stats.median(StrikeZone.ground.compactMap { ground in
            camera.sees(ground) ? camera.image(of: ground).map { map.toCourt(Point2(x: $0.x * width, y: $0.y * height)).distance(to: ground) } : nil
        })
    }

    func testTheStartIsInReachWhereverThePhoneStands() async throws {
        for x in stride(from: -8.0, through: Court.length + 8, by: 2) {
            for y in stride(from: -4.5, through: Court.width + 4.5, by: 2) {
                for lens in CameraLens.allCases {
                    let spot = CourtGuide.Stand.nearest(to: Point2(x: x, y: y))
                    let model = CalibrationModel(width: width, height: height, stand: .init(spot: spot, lens: lens))
                    XCTAssertEqual(model.handles.map(\.name), CameraPlace.handles)
                    XCTAssertNotNil(model.drawing, "\(spot) \(lens)")
                    XCTAssertTrue(model.handles.allSatisfy { (-0.2 * width...1.2 * width).contains($0.px) && (-0.2 * height...1.2 * height).contains($0.py) }, "\(spot)")
                    XCTAssertFalse(model.canGoOn, "nobody has looked at it yet")
                }
            }
        }
    }

    // MARK: Where the phone stands

    func testTheSpotSaysWhatTheAppNeeds() async {
        func stand(_ x: Double, _ y: Double, _ lens: CameraLens = .ultraWide) -> CourtGuide.Stand { .init(spot: Point2(x: x, y: y), lens: lens) }
        XCTAssertEqual([stand(-6, 0), stand(-6, 5), stand(1, -2), stand(5, -2), stand(30, 5)].map(\.place), [.corner, .corner, .corner, .net, .net])
        XCTAssertEqual([stand(-6, 0), stand(-6.4, 11), stand(-8, 5.5), stand(4, -2), stand(11.9, 12), stand(18, 12), stand(29, 5)].map(\.words),
                       ["Sau góc trái, cách 6 m", "Sau góc phải, cách 6 m", "Sau giữa vạch cuối, cách 8 m", "Bên trái sân", "Cạnh cột phải của lưới",
                        "Bên kia lưới, phía phải", "Sau vạch cuối bên kia"])
        for lens in CameraLens.allCases { XCTAssertNil(CourtGuide.Stand(.corner, .right, lens).remark(canWiden: true), "the recommended place") }
        XCTAssertEqual(stand(29, 5).remark(canWiden: true)?.severity, .warning)
        XCTAssertTrue(stand(-6, 0, .wide).remark(canWiden: true)?.text.contains("0,5×") == true, "1× from 6 m misses the corner")
        XCTAssertTrue(stand(-6, 0, .wide).remark(canWiden: false)?.text.contains("0,5×") == false)
        XCTAssertTrue(stand(Court.length / 2, -0.9).remark(canWiden: true)?.text.contains("1×") == true)
        XCTAssertTrue(CourtGuide.Stand(.net, .left, .wide).remark(canWiden: true)?.text.contains("1×") == false)
    }

    func testThePhoneStaysOffTheCourt() async {
        XCTAssertEqual(CourtGuide.Stand.nearest(to: Point2(x: 1, y: 5)), Point2(x: -0.5, y: 5))
        XCTAssertEqual(CourtGuide.Stand.nearest(to: Point2(x: 10, y: 10)), Point2(x: 10, y: Court.width + 0.5))
        XCTAssertEqual(CourtGuide.Stand.nearest(to: Point2(x: -3, y: 5)), Point2(x: -3, y: 5))
        XCTAssertEqual(CourtGuide.Stand.nearest(to: Point2(x: -30, y: -30)), Point2(x: -8, y: -4.5))
    }

    func testTheSpotIsRememberedAndTheOldChoiceTakenOver() async throws {
        func store(_ values: [String: Any]) throws -> UserDefaults {
            let store = try XCTUnwrap(UserDefaults(suiteName: "spot-\(UUID().uuidString)"))
            for (key, value) in values { store.set(value, forKey: key) }
            return store
        }
        let fresh = AppSettings(store: try store(["racketHand": "left"]))
        XCTAssertNil(fresh.phoneSpot)
        XCTAssertEqual(fresh.stand(.ultraWide).spot, Point2(x: -6, y: 0), "the forehand side")
        fresh.racketHand = .right
        XCTAssertEqual(fresh.stand(.wide).spot, Point2(x: -7, y: Court.width))

        let old = try store(["cameraPlace": "net", "guideCorner": "left"])
        let net = AppSettings(store: old)
        XCTAssertFalse(net.wideLens, "1× as before")
        XCTAssertEqual(net.stand(.wide), CourtGuide.Stand(.net, .left, .wide))
        net.phoneSpot = Point2(x: 3, y: -2)
        net.wideLens = true
        let again = AppSettings(store: old)
        XCTAssertEqual(again.stand(.ultraWide), CourtGuide.Stand(spot: Point2(x: 3, y: -2), lens: .ultraWide))
        XCTAssertEqual(AppSettings(store: try store(["cameraPlace": "corner"])).phoneSpot, nil, "never chosen by hand")
    }

    /// A finger is a few pixels off. That is taken as it is: no second question, whatever the picture holds.
    func testAFingerIsNeverSentBack() async throws {
        let middle = Court.width / 2
        let phones = [("behind the corner", CourtGuide.camera(.ultraWide)), ("1×", CourtGuide.camera(.wide)),
                      ("behind the middle", PlacedCamera(eye: Point2(x: -6, y: middle), aim: Point2(x: 9, y: middle), lens: .ultraWide)),
                      ("close, most of the far half outside", PlacedCamera(eye: Point2(x: -3, y: 0), aim: Point2(x: 3, y: 5.5), lens: .wide)),
                      ("beside the court", PlacedCamera(eye: Point2(x: 3, y: -4), aim: Point2(x: 3, y: middle), lens: .ultraWide))]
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
        let model = CalibrationModel(width: width, height: height, stand: .init(), from: old)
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

    func testLinesAreForgottenOnlyWhenThePhoneWasCarriedAway() async {
        let marked = CourtGuide.Stand(spot: Point2(x: -6, y: 0), lens: .ultraWide)
        func isElsewhere(_ x: Double, _ y: Double) -> Bool { CourtGuide.Stand(spot: Point2(x: x, y: y), lens: .ultraWide).isElsewhere(than: marked) }
        XCTAssertFalse(isElsewhere(-4, 1))
        XCTAssertTrue(isElsewhere(-6, 4))
        XCTAssertTrue(CourtGuide.Stand(spot: Point2(x: 3, y: -2)).isElsewhere(than: CourtGuide.Stand(spot: Point2(x: 1, y: -2))), "now in front of the player")
    }

    func testTheFingerFindsThePlaceItSees() async {
        let size = CGSize(width: 300, height: 180), place = Point2(x: -5, y: 3)
        for isOnItsSide in [true, false] {
            let frame = CourtFrame(depth: -9...32, across: -5...16, isOnItsSide: isOnItsSide)
            XCTAssertEqual(frame.point(at: frame.place(place, in: size), in: size).distance(to: place), 0, accuracy: 1e-6)
        }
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
