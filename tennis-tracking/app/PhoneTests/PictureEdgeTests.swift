import CoreGraphics
import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// What the picture does not hold of the court, and of the player.
final class PictureEdgeTests: XCTestCase {
    private func missing(_ camera: PlacedCamera) throws -> MissingGround? {
        let court = Court.points.map(\.position).filter { camera.image(of: $0) != nil }
        let map = try XCTUnwrap(Homography.fit(image: court.map { let p = camera.image(of: $0)!; return Point2(x: p.x * 1920, y: p.y * 1080) }, court: court))
        return MissingGround(CalibrationRecord(validFrom: 0, imageWidth: 1920, imageHeight: 1080, points: [], homography: map.m, rmsM: 0))
    }

    func testAClearHoleIsNamedWithItsRemedy() throws {
        for lens in CameraLens.allCases { XCTAssertNil(try missing(CourtGuide.camera(lens)), "\(lens)") }
        let left = try XCTUnwrap(missing(PlacedCamera(eye: Point2(x: -7, y: 5.5), aim: Point2(x: 6, y: 9), lens: .wide)))
        XCTAssertTrue(left.title.contains("góc trái"), left.title)
        XCTAssertEqual(left.turn, "Xoay máy sang trái một chút")
        XCTAssertTrue(left.remedy(canWiden: true).contains("dùng 0,5×"))
        XCTAssertFalse(left.remedy(canWiden: false).contains("0,5×"))
        let right = try XCTUnwrap(missing(PlacedCamera(eye: Point2(x: -7, y: 5.5), aim: Point2(x: 6, y: 2), lens: .wide)))
        XCTAssertEqual(right.turn, "Xoay máy sang phải một chút")
    }

    // MARK: Feet below the picture

    func testTheEdgeCountsAsFeetOnlyBehindTheBaseline() throws {
        let size = CGSize(width: 1920, height: 1080)
        func ground(_ map: Homography, bottom: Double, _ place: CameraPlace = .corner) -> Point2? {
            PersonBoxes.ground(under: CGRect(x: 900, y: 500, width: 120, height: bottom - 500), in: size, scale: 1, map: map, place: place)
        }
        /// Pixels straight down are metres towards the phone; the lower edge of the picture lies at `edge`.
        func view(edge: Double) throws -> Homography { try XCTUnwrap(Homography(m: [0, -0.01, edge + 10.8, 0.01, 0, -4, 0, 0, 1])) }
        XCTAssertEqual(ground(try view(edge: -1.5), bottom: 1080)?.x ?? 9, -1.5, accuracy: 1e-9)
        XCTAssertNil(ground(try view(edge: 1.5), bottom: 1080), "the player may be metres nearer")
        XCTAssertNotNil(ground(try view(edge: 1.5), bottom: 1000), "the feet are in the picture")
        XCTAssertNil(ground(try view(edge: -1.5), bottom: 1080, .net))
    }
}
