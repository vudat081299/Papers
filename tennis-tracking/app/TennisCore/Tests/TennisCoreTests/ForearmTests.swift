import Foundation
import XCTest
@testable import TennisCore

/// When a stroke has a way of the forearm, in `curves.json` and in the row for the web.
final class ForearmTests: XCTestCase {
    /// The hand hangs below the elbow and turns to the left around every stroke, 90° in 0.3 s.
    private func samples(seconds: Double, strokes: [Double]) -> [MotionSample] {
        (0...Int(seconds * 100)).map { index in
            let t = Double(index) / 100
            let isSwing = strokes.contains { t >= $0 - 0.2 && t < $0 + 0.1 }
            // Up in the frame of the Watch, tilted by 30° so that the hand points down; the turn goes around it.
            let up = (x: -0.5, z: 0.75.squareRoot()), rate = isSwing ? Double.pi / 2 / 0.3 : 0
            return MotionSample(t: t, seq: UInt32(index), acc: .zero, gyro: Vec3(x: Float(up.x * rate), y: 0, z: Float(up.z * rate)),
                                gravity: Vec3(x: Float(-up.x), y: 0, z: Float(-up.z)), quat: .zero)
        }
    }

    private func strokes(_ times: [Double]) -> [StrokeEvent] {
        times.enumerated().map { StrokeEvent(eventID: "\($0)", tWatch: $1, tVideo: nil, peakDPS: 900, kind: .forehand, confidence: 1) }
    }

    private func manifest(_ samples: [MotionSample], axes: DeviceInfo.Axes = .coreMotion) -> MotionManifest {
        var device = DeviceInfo.appleWatch(id: "w", model: nil, os: nil, wrist: .right, readsHeart: false)
        device.axes = axes
        return MotionManifest(sessionID: "s", sampleRate: 100, sampleCount: samples.count, firstT: 0, lastT: samples.last?.t ?? 0, gaps: [], marks: [], chunks: [], device: device)
    }

    private func session(_ events: [StrokeEvent], _ samples: [MotionSample], wrist: Hand = .right, axes: DeviceInfo.Axes = .coreMotion, curves: CurveFile? = nil) -> WebSession {
        WebSession(info: SessionInfo(sessionID: "s", playerID: "p", racketHand: .right, watchWrist: wrist), manifest: manifest(samples, axes: axes),
                   found: events, events: events, labels: [], outcomes: [], positions: [], sync: nil, blocks: [], samples: samples, synthetic: false, curves: curves)
    }

    func testTheHandGoesAheadAndDown() throws {
        let samples = samples(seconds: 10, strokes: [5])
        XCTAssertEqual(ForearmPath.side(samples), 1)
        let packed = try XCTUnwrap(ForearmPath.make(samples, around: 5, side: 1))
        let bytes = try XCTUnwrap(Data(base64Encoded: packed)).map { Double(Int8(bitPattern: $0)) * 360 / 256 }
        // From −45° on the right to +45° on the left of the way it goes, seen from a hand 30° below the elbow.
        XCTAssertEqual(bytes[0], -135, accuracy: 3)
        XCTAssertEqual(bytes[150], -45, accuracy: 3)
        for point in 0..<51 {
            XCTAssertEqual(bytes[3 * point + 1], -30, accuracy: 1.5)
            XCTAssertEqual(bytes[3 * point + 2], 0, accuracy: 1.5)
        }
        XCTAssertNil(ForearmPath.make(samples, around: 0.9, side: 1), "the second before it was not recorded")
    }

    func testOnlyAWatchWithKnownAxesOnTheRacketArmTells() {
        let events = strokes([5]), samples = samples(seconds: 10, strokes: [5])
        let whole = session(events, samples)
        XCTAssertEqual(whole.strokes[0].arm?.count, 204)
        XCTAssertEqual([whole.armFromS, whole.armStepS], [-0.6, 0.02])
        XCTAssertNil(session(events, samples, wrist: .left).strokes[0].arm)
        let strange = session(events, samples, axes: .unknown).strokes[0]
        XCTAssertNil(strange.arm)
        XCTAssertNotNil(strange.curve)
        var file = CurveFile(strokes: events, samples: samples, measuresArm: true)
        XCTAssertEqual(session(events, samples, curves: file), whole)
        file.curves[0].arm = nil
        XCTAssertNil(session(events, samples, curves: file).strokes[0].arm, "not worked out a second time")
    }

    func testTooManyStrokesGoWithoutIt() {
        let times = (0...TennisConfig.webArmMaxStrokes).map { 2 + Double($0) / 100 }
        let samples = samples(seconds: 20, strokes: [5])
        let record = ForearmPath.make(samples, around: 5, side: 1)
        let file = CurveFile(curves: strokes(times).map { .init(eventID: $0.eventID, tWatch: $0.tWatch, curve: [], arm: record) })
        XCTAssertTrue(session(strokes(times), samples, curves: file).strokes.allSatisfy { $0.arm == nil && $0.curve != nil })
        XCTAssertTrue(session(strokes(times.dropLast()), samples, curves: file).strokes.allSatisfy { $0.arm != nil })
    }

    func testAFileFromBeforeTheForearmIsMadeAgain() throws {
        let events = strokes([5, 8]), samples = samples(seconds: 12, strokes: [5, 8])
        let file = CurveFile(strokes: events, samples: samples, measuresArm: true)
        XCTAssertTrue(file.holds(events))
        XCTAssertTrue(CurveFile(strokes: events, samples: samples, measuresArm: false).holds(events), "worked out, only without a way")
        let old = #"{"from_s":-1,"step_s":0.02,"curves":[{"event_id":"0","t_watch":5,"curve":[1,null]},{"event_id":"1","t_watch":7,"curve":[2]}]}"#
        let before = try TennisJSON.decode(CurveFile.self, from: Data(old.utf8))
        XCTAssertFalse(before.holds(strokes([5])))
        XCTAssertEqual(before.remainder(for: events)?.curves.map(\.eventID), ["0"], "the other one is at another time now")
        XCTAssertNil(before.remainder(for: strokes([6])))
    }

    /// A row over 2,000,000 bytes of `jsonb` text is refused by the server. Postgres puts a space after every comma and colon.
    func testTheLongestRowFitsTheServer() throws {
        let count = TennisConfig.webArmMaxStrokes
        let events = (0..<count).map { StrokeEvent(eventID: UUID().uuidString.lowercased(), tWatch: 100 + Double($0) * 4.8, tVideo: 100 + Double($0) * 4.8, peakDPS: 1999, kind: .forehandVolley, confidence: 0.123) }
        let curves = CurveFile(curves: events.map { .init(eventID: $0.eventID, tWatch: $0.tWatch, curve: [Int?](repeating: 1888, count: 101), arm: String(repeating: "A", count: 204)) })
        var motion = manifest([])
        (motion.sampleCount, motion.lastT) = (720_000, 7300)
        motion.heart = (0..<1440).map { HeartReading(t: Double($0) * 5 + 100.123, bpm: 166) }
        let positions = (0..<72_000).map { PositionRecord(tVideo: 100 + Double($0) / 10, point: Point2(x: -3.33 + Double($0 % 7), y: -12.34)) }
        let outcomes = events.map { OutcomeRecord(eventID: $0.eventID, tWatch: $0.tWatch, outcome: .unsure) }
        let web = WebSession(info: SessionInfo(sessionID: "s", playerID: "p", racketHand: .right, watchWrist: .right), manifest: motion, found: events, events: events,
                             labels: [], outcomes: outcomes, positions: positions, sync: SyncRecord(a: 1, b: 0, status: .ok), blocks: [], samples: [], synthetic: false, curves: curves)
        XCTAssertEqual(web.strokes.count, count)
        XCTAssertGreaterThan(web.track?.x.count ?? 0, 14_000)
        let json = try JSONEncoder().encode(web)
        let spaces = json.count { $0 == UInt8(ascii: ",") || $0 == UInt8(ascii: ":") }
        XCTAssertLessThan(json.count + spaces, 2_000_000)
    }
}
