import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// Taps of a hand that is not perfect, on pictures from the recommended places.
final class CalibrationNoiseTests: XCTestCase {
    /// The same numbers on every machine.
    private struct Dice: RandomNumberGenerator {
        var state: UInt64
        mutating func next() -> UInt64 {
            state = state &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
            return state ^ (state >> 31)
        }
        mutating func normal() -> Double {
            (-2 * log(Double.random(in: 1e-9..<1, using: &self))).squareRoot() * cos(2 * .pi * Double.random(in: 0..<1, using: &self))
        }
    }

    /// `slip`: this crossing is tapped so many pixels too far to the side.
    private func taps(_ place: CameraPlace, _ lens: CameraLens, _ names: [String]? = nil, noise: Double = 2, dice: inout Dice,
                      slip: (name: String, pixels: Double)? = nil) -> [CalibrationPoint] {
        let camera = CourtGuide.camera(place, lens)
        return (names ?? place.crossings).compactMap { name in
            guard let court = Court.position(named: name), let image = camera.image(of: court), (0...1).contains(image.x), (0...1).contains(image.y) else { return nil }
            let off = slip?.name == name ? slip!.pixels : 0
            return CalibrationPoint(name: name, px: image.x * 1920 + noise * dice.normal() + off, py: image.y * 1080 + noise * dice.normal())
        }
    }

    /// The far lines are metres off by one pixel at 0.5×. That says nothing about where the player stands.
    func testACarefulHandIsNotSentBack() {
        for (place, lens) in [(CameraPlace.corner, CameraLens.ultraWide), (.corner, .wide), (.net, .wide)] {
            var dice = Dice(state: 5)
            let refused = (0..<60).filter { _ in
                let points = taps(place, lens, dice: &dice)
                return !CalibrationSolver.isReady(points, solution: CalibrationSolver.solve(points), place: place)
            }.count
            XCTAssertLessThanOrEqual(refused, 1, "\(place) \(lens)")
        }
    }

    func testTheWrongTapIsTheOneToTapAgain() {
        let some = ["near_base_left_doubles", "near_base_right_singles", "near_service_left_singles", "near_service_center", "net_left_doubles", "net_right_singles",
                    "far_service_center", "far_base_left_singles"]
        var dice = Dice(state: 9)
        let named = some.map { wrong in
            CalibrationSolver.solve(taps(.corner, .ultraWide, some, noise: 1, dice: &dice, slip: (wrong, 45)))?.worst == wrong
        }
        XCTAssertGreaterThanOrEqual(named.filter { $0 }.count, 7, "\(named)")
    }
}
