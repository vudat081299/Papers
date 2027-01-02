import Foundation
import XCTest
@testable import TennisCore

/// When a stroke has a way of the wrist, in `curves.json` and in the row for the web.
final class WristTests: XCTestCase {
    /// The hand hangs below the elbow. Around every stroke it goes 1.5 m along the y axis of the Watch, up to 8 m/s, and is held up for one sample 0.02 s after the fastest moment.
    private func samples(seconds: Double, strokes: [Double], jolt: Float = 8) -> [MotionSample] {
        let up = (x: Float(-0.5), z: Float(0.75.squareRoot()))
        return (0...Int(seconds * 100)).map { index in
            let t = Double(index) / 100
            let gain = strokes.reduce(0) { $0 - 8 * (t - $1) / 0.0056 * exp(-pow((t - $1) / 0.075, 2) / 2) }
            let isHit = strokes.contains { abs(t - $0 - 0.02) < 0.005 }
            // What the Watch calls acceleration points the other way than the push.
            return MotionSample(t: t, seq: UInt32(index), acc: Vec3(x: 0, y: Float(-gain / 9.80665) + (isHit ? jolt : 0), z: 0), gyro: .zero,
                                gravity: Vec3(x: -up.x, y: 0, z: -up.z), quat: .zero)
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

    func testTheWristGoesStraightAhead() throws {
        let samples = samples(seconds: 10, strokes: [5])
        XCTAssertEqual(WristPath.side(samples), 1)
        XCTAssertEqual(try XCTUnwrap(WristPath.snap(samples, around: 5)), 5.02, accuracy: 1e-9)
        let path = try XCTUnwrap(WristPath(samples, around: 5.02, side: 1))
        XCTAssertEqual(path.points.count, 51)
        XCTAssertEqual(path.points[30], .zero)
        XCTAssertLessThan(path.points[20].y, -0.6)
        XCTAssertGreaterThan(path.points[40].y, 0.2)
        for point in path.points { XCTAssertEqual(abs(point.x) + abs(point.z), 0, accuracy: 0.04) }  // the jolt tilts what is taken for up a little
        XCTAssertEqual(path.pull.firstIndex(of: path.pull.max()!), 30, "hardest at the hit")
        XCTAssertEqual(try XCTUnwrap(path.hold).height, -30, accuracy: 0.5)
        let back = try XCTUnwrap(WristPath(packed: path.packed))
        for (a, b) in zip(back.points, path.points) { XCTAssertEqual((a - b).max(), 0, accuracy: TennisConfig.webWristUnitM) }
        XCTAssertNil(WristPath(samples, around: 0.9, side: 1), "the second before it was not recorded")
    }

    func testWithoutAJoltNothingIsSaidOfTheHit() {
        let missed = WristRecord(samples(seconds: 10, strokes: [5], jolt: 1), around: 5, side: 1, hand: .right)
        XCTAssertEqual(missed.wrist?.count, 272)
        XCTAssertEqual([missed.snapS, missed.heightDeg.map(Double.init), missed.rollDeg.map(Double.init)], [nil, nil, nil])
        let still = WristRecord(samples(seconds: 10, strokes: []), around: 5, side: 1, hand: .right)
        XCTAssertEqual(still, WristRecord(), "the wrist goes nowhere")
    }

    func testTheRollOfALeftHandedPlayerIsMirrored() throws {
        var samples = samples(seconds: 10, strokes: [5])
        // The back of the hand turned by 40° about the forearm.
        for index in samples.indices {
            let up = -samples[index].gravity.z
            samples[index].gravity.y = -up * Float(sin(40 * Double.pi / 180))
            samples[index].gravity.z = -up * Float(cos(40 * Double.pi / 180))
        }
        let (right, left) = (WristRecord(samples, around: 5, side: 1, hand: .right), WristRecord(samples, around: 5, side: 1, hand: .left))
        XCTAssertEqual(Double(abs(try XCTUnwrap(right.rollDeg))), 40, accuracy: 3)
        XCTAssertEqual(right.rollDeg, left.rollDeg.map { -$0 })
        XCTAssertEqual(right.wrist, left.wrist)
    }

    func testHowFastTheWristTurnsIntoTheBall() {
        var curve: [Int?] = (0...100).map { 1000 + 20 * ($0 - 50) }
        XCTAssertEqual(SwingCurve.turnIn(curve, snapS: 0, kind: .forehand), 950)
        XCTAssertEqual(SwingCurve.turnIn(curve, snapS: 0.01, kind: .backhand), 960)
        XCTAssertEqual(SwingCurve.turnIn(curve, snapS: 0, kind: .overhead), 980)
        XCTAssertNil(SwingCurve.turnIn(curve, snapS: nil, kind: .forehand))
        XCTAssertNil(SwingCurve.turnIn(curve, snapS: 0, kind: .forehandVolley))
        curve[47] = nil
        XCTAssertNil(SwingCurve.turnIn(curve, snapS: 0, kind: .forehand))
    }

    func testACurveIsLaidOnItsJolt() {
        let curve: [Int?] = (0...100).map { $0 == 80 ? nil : $0 * 10 }
        let moved = SwingCurve.centered(curve, at: 0.03)
        XCTAssertEqual(moved.count, 101)
        XCTAssertEqual(moved[50], 515)
        XCTAssertEqual(moved[98], 995)
        XCTAssertNil(moved[99], "after the end")
        XCTAssertEqual(moved.indices.filter { moved[$0] == nil }, [78, 79, 99, 100].sorted().filter { moved[$0] == nil })
        XCTAssertEqual(SwingCurve.centered(curve, at: 0), curve)
    }

    func testOnlyAWatchWithKnownAxesOnTheRacketArmTells() {
        let events = strokes([5]), samples = samples(seconds: 10, strokes: [5])
        let whole = session(events, samples)
        XCTAssertEqual(whole.strokes[0].wrist?.count, 272)
        XCTAssertEqual(whole.strokes[0].snapS, 0.02)
        XCTAssertEqual([whole.wristFromS, whole.wristStepS], [-0.6, 0.02])
        XCTAssertNil(session(events, samples, wrist: .left).strokes[0].wrist)
        let strange = session(events, samples, axes: .unknown).strokes[0]
        XCTAssertNil(strange.wrist)
        XCTAssertNotNil(strange.curve)
        var file = CurveFile(strokes: events, samples: samples, hand: .right, measuresPath: true)
        XCTAssertEqual(session(events, samples, curves: file), whole)
        file.curves[0].path = WristRecord()
        XCTAssertNil(session(events, samples, curves: file).strokes[0].wrist, "not worked out a second time")
    }

    func testTooManyStrokesGoWithoutIt() {
        let times = (0...TennisConfig.webWristMaxStrokes).map { 2 + Double($0) / 100 }
        let samples = samples(seconds: 20, strokes: [5])
        let record = WristRecord(samples, around: 5, side: 1, hand: .right)
        let file = CurveFile(curves: strokes(times).map { .init(eventID: $0.eventID, tWatch: $0.tWatch, curve: [], path: record) })
        XCTAssertTrue(session(strokes(times), samples, curves: file).strokes.allSatisfy {
            $0.wrist == nil && $0.snapS == nil && $0.heightDeg == nil && $0.rollDeg == nil && $0.curve != nil
        })
        XCTAssertTrue(session(strokes(times.dropLast()), samples, curves: file).strokes.allSatisfy { $0.wrist != nil })
    }

    func testAFileFromBeforeThePathIsMadeAgain() throws {
        let events = strokes([5, 8]), samples = samples(seconds: 12, strokes: [5, 8])
        let file = CurveFile(strokes: events, samples: samples, hand: .right, measuresPath: true)
        XCTAssertTrue(file.holds(events))
        XCTAssertTrue(CurveFile(strokes: events, samples: samples, hand: .right, measuresPath: false).holds(events), "worked out, only without a way")
        let old = #"{"from_s":-1,"step_s":0.02,"arm_from_s":-0.6,"arm_step_s":0.02,"curves":[{"event_id":"0","t_watch":5,"curve":[1,null],"arm":"AAAA"},{"event_id":"1","t_watch":7,"curve":[2]}]}"#
        let before = try TennisJSON.decode(CurveFile.self, from: Data(old.utf8))
        XCTAssertFalse(before.holds(strokes([5])))
        XCTAssertEqual(try TennisJSON.decode(CurveFile.self, from: TennisJSON.encode(file)), file)
        XCTAssertEqual(before.remainder(for: events)?.curves.map(\.eventID), ["0"], "the other one is at another time now")
        XCTAssertNil(before.remainder(for: strokes([6])))
    }

    func testAFileFromBeforeTheWatchWasDrawnIsMadeAgainButKeepsItsPaths() {
        let events = strokes([5])
        var file = CurveFile(strokes: events, samples: samples(seconds: 10, strokes: [5]), hand: .right, measuresPath: true)
        file.wristHoldS = nil
        XCTAssertFalse(file.holds(events))
        XCTAssertEqual(file.remainder(for: events), file)
    }

    /// A row over 3 MB of `jsonb` text is refused by the server. Postgres puts a space after every comma and colon.
    func testTheLongestRowFitsTheServer() throws {
        let count = TennisConfig.webWristMaxStrokes
        let events = (0..<count).map {
            StrokeEvent(eventID: UUID().uuidString.lowercased(), tWatch: 100 + Double($0) * 4.8, tVideo: 100 + Double($0) * 4.8, peakDPS: 1999,
                        kind: .forehandVolley, confidence: 0.123)
        }
        let path = WristRecord(snapS: -0.123, wrist: String(repeating: "A", count: 272), heightDeg: -88, rollDeg: -178, face: [-0.57, -0.58, -0.59], top: [-0.57, -0.58, -0.59])
        let curves = CurveFile(curves: events.map { .init(eventID: $0.eventID, tWatch: $0.tWatch, curve: [Int?](repeating: 1888, count: 101), path: path) })
        var motion = manifest([])
        (motion.sampleCount, motion.lastT) = (720_000, 7300)
        motion.heart = (0..<1440).map { HeartReading(t: Double($0) * 5 + 100.123, bpm: 166) }
        let positions = (0..<72_000).map { PositionRecord(tVideo: 100 + Double($0) / 10, point: Point2(x: -3.33 + Double($0 % 7), y: -12.34)) }
        let outcomes = events.map { OutcomeRecord(eventID: $0.eventID, tWatch: $0.tWatch, outcome: .unsure) }
        let web = WebSession(info: SessionInfo(sessionID: "s", playerID: "p", racketHand: .right, watchWrist: .right), manifest: motion, found: events, events: events,
                             labels: [], outcomes: outcomes, positions: positions, sync: SyncRecord(a: 1, b: 0, status: .ok), blocks: [], samples: [], synthetic: false,
                             curves: curves)
        XCTAssertEqual(web.strokes.count, count)
        XCTAssertGreaterThan(web.track?.x.count ?? 0, 14_000)
        let json = try JSONEncoder().encode(web)
        let spaces = json.count { $0 == UInt8(ascii: ",") || $0 == UInt8(ascii: ":") }
        XCTAssertLessThan(json.count + spaces, 3_000_000)
    }
}
