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

    func testAWrongHandIsNoticed() throws {
        /// Surer of a turn to the right than of its mirror image, but only while it is strong.
        struct RightHander: StrokeClassifying {
            let version = "test"
            func probabilities(window: [Float]) throws -> [Double]? {
                let sure = (window[(5 * 90)...].max() ?? 0) > 6 ? 0.98 : 0.7
                return [sure, 0, 0, 0, 0, 1 - sure]
            }
        }
        func verdict(_ racket: Hand, _ wrist: Hand, strokes: Int = 24) throws -> HandVerdict {
            let samples = (0..<(300 * strokes + 300)).map { i in
                let t = Double(i) / 100, near = (t / 3).rounded() * 3
                let turn = near >= 3 && near <= Double(3 * strokes) ? 12 * exp(-pow((t - near) / 0.1, 2)) : 0
                return MotionSample(t: t, seq: UInt32(i), acc: .zero, gyro: Vec3(x: 0, y: 0, z: Float(turn)), gravity: Vec3(x: 0, y: 0, z: -1), quat: .zero)
            }
            return try RightHander().handVerdict(samples: samples, info: SessionInfo(sessionID: "s", playerID: "p", racketHand: racket, watchWrist: wrist))
        }
        XCTAssertEqual(try verdict(.right, .right), .fine)
        XCTAssertEqual(try verdict(.left, .left), .racketHandSwapped)
        XCTAssertEqual(try verdict(.left, .right), .tooFew, "which arm it was needs more peaks")
        XCTAssertEqual(try verdict(.left, .right, strokes: 101), .onRacketHand)
        XCTAssertEqual(try NoClassifier().handVerdict(samples: samples, info: SessionInfo(sessionID: "s", playerID: "p", racketHand: .right, watchWrist: .right)), .tooFew)
    }

    func testTheOtherWristIsScanned() throws {
        /// A stroke is centred when the strongest turn is in the middle of the window.
        struct ByMiddle: StrokeClassifying {
            let version = "test"
            func probabilities(window: [Float]) throws -> [Double]? {
                let middle = Double(window[(5 * 90 + 57)..<(5 * 90 + 64)].map(abs).max() ?? 0) / 20
                return [middle, 0, 0, 0, 0, 1 - middle]
            }
        }
        let samples = (0...3000).map { i in
            let t = Double(i) / 100
            let turn = [8.0, 20].map { 20 * exp(-pow((t - $0) / 0.1, 2)) }.reduce(0, +)
            return MotionSample(t: t, seq: UInt32(i), acc: .zero, gyro: Vec3(x: 0, y: 0, z: Float(turn)), gravity: Vec3(x: 0, y: 0, z: -1), quat: .zero)
        }
        let info = SessionInfo(sessionID: "s", playerID: "p", racketHand: .right, watchWrist: .left)
        let found = try XCTUnwrap(ByMiddle().scan(samples: samples, info: info) { _ in })
        XCTAssertEqual(found.map(\.kind), [.forehand, .forehand])
        XCTAssertEqual(found[0].t, 8, accuracy: 0.2)
        XCTAssertEqual(found[1].t, 20, accuracy: 0.2)
        XCTAssertNil(try NoClassifier().scan(samples: samples, info: info) { _ in }, "no model, no answer")
    }

    #if !canImport(PhoneLogic)
    /// The packages in the app answer what the trained networks answered in Python.
    func testTheShippedModelsMatchPyTorch() async throws {
        struct Model: Decodable { let version: String; let probabilities: [[Double]] }
        struct Reference: Decodable { let windows: [[Float]]; let models: [String: Model] }
        let file = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../fixtures/model.json")
        let reference = try JSONDecoder().decode(Reference.self, from: Data(contentsOf: file))
        XCTAssertEqual(reference.models.count, 2)
        for (name, model) in reference.models {
            let classifier = try await CoreMLClassifier.bundled(name)
            XCTAssertEqual(classifier.version, model.version, name)
            for (window, expected) in zip(reference.windows, model.probabilities) {
                let found = try XCTUnwrap(classifier.probabilities(window: window))
                XCTAssertEqual(found.count, expected.count)
                for (mine, theirs) in zip(found, expected) { XCTAssertEqual(mine, theirs, accuracy: 2e-3, name) }
            }
        }
    }
    #endif
}
