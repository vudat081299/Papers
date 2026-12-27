import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class ClassifierTests: XCTestCase {
    /// Says forehand when the first gyro z it sees is positive, backhand when it is not.
    private struct BySide: StrokeClassifying {
        let version = "test"
        func probabilities(window: [Float]) throws -> [Double]? { window[5 * 90] > 0 ? [1, 0, 0, 0, 0, 0] : [0, 1, 0, 0, 0, 0] }
    }

    private let samples = (0...200).map {
        MotionSample(t: Double($0) / 100, seq: UInt32($0), acc: .zero, gyro: Vec3(x: 0, y: 0, z: 5), gravity: Vec3(x: 0, y: 0, z: -1), quat: .zero)
    }

    private func kind(racket: Hand, wrist: Hand, center: Double = 1.2) throws -> StrokeKind {
        let info = SessionInfo(sessionID: "s", playerID: "p", racketHand: racket, watchWrist: wrist)
        return try BySide().classify(samples: samples, center: center, info: info).kind
    }

    func testTheHandReachesTheModel() throws {
        XCTAssertEqual(try kind(racket: .right, wrist: .right), .forehand)
        XCTAssertEqual(try kind(racket: .left, wrist: .left), .backhand, "the same turn is the other stroke for a left-hander")
    }

    func testNothingIsNamedFromTheOtherWristOrWithoutData() throws {
        XCTAssertEqual(try kind(racket: .right, wrist: .left), .unknown)
        XCTAssertEqual(try kind(racket: .right, wrist: .right, center: 1.8), .unknown)
    }
}
