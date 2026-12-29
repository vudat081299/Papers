import Foundation
import XCTest
@testable import TennisCore

final class AlgorithmTests: XCTestCase {
    private func motion(_ times: [Double]) -> [MotionSample] {
        times.enumerated().map {
            MotionSample(t: $1, seq: UInt32($0), acc: Vec3(x: Float($1), y: 0, z: 0), gyro: Vec3(x: 0, y: 0, z: 1),
                         gravity: .zero, quat: .zero)
        }
    }

    func testPeakPlateauAndDistance() {
        XCTAssertEqual(StrokeDetector.peaks(t: [0, 1, 2, 3, 4, 5], dps: [0, 500, 500, 500, 500, 0]), [2])
        XCTAssertEqual(StrokeDetector.peaks(t: [0, 0.1, 0.2, 0.3, 0.4], dps: [0, 500, 100, 900, 0]), [3])
        XCTAssertEqual(StrokeDetector.peaks(t: [0, 1, 2], dps: [900, 500, 900]), [])
        XCTAssertEqual(StrokeDetector.peaks(t: [], dps: []), [])
        // The top peak removes its neighbour, which then cannot remove the third.
        XCTAssertEqual(StrokeDetector.peaks(t: [0, 0.5, 0.6, 1.0, 1.1, 1.6, 1.7], dps: [0, 900, 0, 800, 0, 500, 0]), [1, 5])
    }

    func testWindowInterpolatesAndRefusesHoles() throws {
        let full = motion((0...300).map { Double($0) / 100 })
        func make(_ samples: [MotionSample], _ center: Double) -> [Float]? { MotionWindow.make(samples: samples, center: center, racketHand: .right) }
        let window = try XCTUnwrap(make(full, 1.5))
        XCTAssertEqual(window.count, 540)
        XCTAssertEqual(window[0], -0.5, accuracy: 1e-6)
        XCTAssertEqual(window[89], -Float(0.5 + 89.0 / 60), accuracy: 1e-6)
        XCTAssertEqual(window[5 * 90], 1)
        XCTAssertNil(make(full, 0.95), "starts before the data")
        XCTAssertNil(make(full, 2.6), "ends after the data")
        XCTAssertNil(make([], 1))
        let holed = full.filter { $0.t < 1.5 || $0.t > 1.56 }
        XCTAssertNil(make(holed, 1.5))
        XCTAssertNil(make(holed, 1.05))
        XCTAssertNotNil(make(holed, 1.0), "the hole is after the window")
        XCTAssertNil(make(full.filter { $0.t < 1.501 || $0.t > 1.554 }, 1.5),
                     "a hole that no sample instant touches at its ends still counts")
    }

    func testWindowTurnsCoreMotionIntoSpecificForceAndMirrorsTheLeftHand() throws {
        let still = (0...300).map {
            MotionSample(t: Double($0) / 100, seq: UInt32($0), acc: Vec3(x: 0.5, y: 0.25, z: 0), gyro: Vec3(x: 1, y: 2, z: 3),
                         gravity: Vec3(x: 0, y: 0, z: -1), quat: .zero)
        }
        let right = try XCTUnwrap(MotionWindow.make(samples: still, center: 1.5, racketHand: .right))
        let left = try XCTUnwrap(MotionWindow.make(samples: still, center: 1.5, racketHand: .left))
        XCTAssertEqual((0..<6).map { right[$0 * 90] }, [-0.5, -0.25, 1, 1, 2, 3])
        XCTAssertEqual((0..<6).map { left[$0 * 90] }, [0.5, -0.25, 1, 1, -2, -3])
    }

    func testClassification() {
        XCTAssertEqual(Classification.kind(probabilities: [0.1, 0.7, 0.1, 0.05, 0.03, 0.02]).kind, .backhand)
        XCTAssertEqual(Classification.kind(probabilities: [0, 0.16, 0.84, 0, 0, 0]).kind, .unknown)
        XCTAssertEqual(Classification.kind(probabilities: [0, 0.15, 0.85, 0, 0, 0]).kind, .forehandVolley)
        XCTAssertEqual(Classification.kind(probabilities: [0.6, 0.4, 0, 0, 0, 0]).kind, .forehand)
        XCTAssertEqual(Classification.kind(probabilities: [0.59, 0.41, 0, 0, 0, 0]).kind, .unknown)
        XCTAssertEqual(Classification.kind(probabilities: [0, 0, 0, 0, 0, 1]).kind, StrokeKind.none)
        XCTAssertEqual(Classification.kind(probabilities: [1]).kind, .unknown)
    }

    func testClapsIgnoreEvenRhythmAndSilence() {
        XCTAssertEqual(ClapFinder.groups([1, 1.5, 2.6, 9, 9.5, 10, 10.5]), [[1, 1.5, 2.6]])
        XCTAssertEqual(ClapFinder.audio(samples: [Float](repeating: 0, count: 48_000), sampleRate: 48_000, startTime: 0), [])
        XCTAssertEqual(ClapFinder.audio(samples: [], sampleRate: 48_000, startTime: 0), [])
    }

    private let claps: [[Double]] = [[100, 100.5, 101.5], [900, 900.6, 901.8], [1700, 1700.4, 1701.5]]

    func testSyncDropsAGroupHeardByOneDevice() {
        let video = claps.map { $0.map { $0 + 7 } } + [[400, 400.5, 401.6]]
        let record = ClockSync.fit(watch: claps, video: video)
        XCTAssertEqual(record.status, .ok)
        XCTAssertEqual(record.b, 7, accuracy: 1e-6)
        XCTAssertEqual(record.anchors.filter { $0.use == .check }.map(\.tWatch), claps[1])
        XCTAssertEqual(record.toWatch(record.toVideo(123.4)), 123.4, accuracy: 1e-9)
        XCTAssertEqual(ClockSync.fit(watch: [], video: video), SyncRecord(a: 1, b: 0, status: .failed))
    }

    /// Equal counts are no proof that group i is group i.
    func testSyncPairsByRhythmWhenEachDeviceMissedAnotherGroup() {
        let video = [claps[1], claps[2], [2500, 2500.7, 2501.6]].map { $0.map { $0 - 50 } }
        let record = ClockSync.fit(watch: claps, video: video)
        XCTAssertEqual(record.status, .unverified)
        XCTAssertEqual(record.a, 1, accuracy: 1e-9)
        XCTAssertEqual(record.toVideo(1000), 950, accuracy: 1e-6)
        XCTAssertEqual(record.anchors.count, 6)
    }

    func testSyncRefusesToGuessBetweenTwoOffsets() {
        let same = [100, 100.5, 101.5]
        XCTAssertEqual(ClockSync.fit(watch: [same], video: [same, same.map { $0 + 30 }]).status, .failed)
        // A second group settles it.
        let both = [same, [140, 140.6, 141.9]]
        let record = ClockSync.fit(watch: both, video: both + [same.map { $0 + 30 }])
        XCTAssertEqual(record.status, .unverified)
        XCTAssertEqual(record.b, 0)
    }

    func testSyncRhythmTolerance() {
        XCTAssertEqual(ClockSync.fit(watch: [[100, 100.5, 101.5]], video: [[100, 100.55, 101.55]]).status, .unverified)
        XCTAssertEqual(ClockSync.fit(watch: [[100, 100.5, 101.5]], video: [[100, 100.57, 101.57]]).status, .failed)
        XCTAssertEqual(ClockSync.fit(watch: [[100, 100.5, 101.5]], video: [[100, 100.5, 101.57]]).status, .failed)
    }

    func testSyncOverTwoHoursOfDrift() throws {
        func record(_ drift: Double, at times: [Double] = [0, 3600, 7200]) -> SyncRecord {
            let rhythms: [[Double]] = [[0, 0.5, 1.5], [0, 0.6, 1.8], [0, 0.4, 1.5]]
            let watch: [[Double]] = zip(times, rhythms).map { start, rhythm in rhythm.map { 1000 + start + $0 } }
            return ClockSync.fit(watch: watch, video: watch.map { $0.map { (1 + drift) * $0 + 40 } })
        }
        // 0.36 s from end to end, more than the fixed 0.25 s.
        for drift in [5e-5, -5e-5, 1.9e-4] {
            let good = record(drift)
            XCTAssertEqual(good.status, .ok, "\(drift)")
            XCTAssertEqual(good.anchors.count, 9)
            XCTAssertEqual(good.a, 1 + drift, accuracy: 1e-9)
            XCTAssertLessThan(try XCTUnwrap(good.holdoutErrorS), 1e-6)
            XCTAssertEqual(record(drift, at: [0, 7200]).status, .unverified)
        }
        for drift in [2.1e-4, -2.1e-4, 3e-4, 1e-3] {
            XCTAssertEqual(record(drift).status, .failed, "\(drift)")
            XCTAssertEqual(record(drift, at: [0, 7200]).status, .failed, "\(drift)")
        }
    }

    func testSyncTieBreaks() {
        func group(_ start: Double) -> [Double] { [start, start + 0.5, start + 1.5] }
        // At 7200 s both video groups agree with the first pair; the nearer one is kept.
        let once = ClockSync.fit(watch: [group(0), group(3600), group(7200)],
                                 video: [group(10), group(3610), group(7210.1), group(7211.6)])
        XCTAssertEqual(once.anchors.filter { $0.tWatch >= 7200 }.map(\.tVideo), group(7210.1))
        // Without the group in the middle, two offsets explain two groups each.
        XCTAssertEqual(ClockSync.fit(watch: [group(0), group(7200)], video: [group(10), group(7210.1), group(7211.6)]).status, .failed)

        // Offsets 0, 0.2, 0.41, 0.6: the two in the middle agree, and each gathers three. The spread is 0.41 around 0.2
        // and 0.40 around 0.41, so the first pair is the one left out.
        let watch = [0.0, 100, 250, 470].map(group)
        let tie = ClockSync.fit(watch: watch, video: [0, 100.2, 250.41, 470.6].map(group))
        XCTAssertEqual(tie.anchors.map(\.tWatch), watch.dropFirst().flatMap { $0 })
        XCTAssertEqual(tie.b, 0.4, accuracy: 1e-9)
    }

    func testSyncFitsNoSlopeOverAShortSpan() {
        func record(span: Double) -> SyncRecord {
            let watch = [[100, 100.5, 101.5], [100 + span, 100.6 + span, 101.8 + span]]
            return ClockSync.fit(watch: watch, video: [watch[0], watch[1].map { $0 + 0.02 }])
        }
        XCTAssertEqual(record(span: 599).a, 1)
        XCTAssertEqual(record(span: 599).b, 0.01, accuracy: 1e-9)
        XCTAssertGreaterThan(record(span: 601).a, 1.00003)
        XCTAssertEqual(record(span: 601).status, .unverified)
        XCTAssertEqual(ClockSync.fit(watch: [claps[0], claps[1]], video: [claps[0], claps[1].map { $0 + 0.2 }]).status, .failed,
                       "250 ppm is no clock drift")
    }

    func testAlignNeedsTwentyStrokes() {
        let strokes = (0..<19).map { Double($0 * $0) }
        XCTAssertNil(ClockSync.alignStrokes(watch: strokes, video: strokes, maxShift: 5))
        let enough = (0..<25).map { Double($0 * $0) }
        let match = ClockSync.alignStrokes(watch: enough, video: enough.map { $0 - 1.03 }, maxShift: 5)
        XCTAssertEqual(match?.offset ?? 0, -1.03, accuracy: 1e-9)
        XCTAssertEqual(match?.matches, 25)
    }

    func testHomographyRefusesDegeneratePoints() {
        let line = (0..<6).map { Point2(x: Double($0), y: Double($0)) }
        XCTAssertNil(Homography.fit(image: line, court: line))
        XCTAssertNil(Homography.fit(image: Array(line.prefix(3)), court: Array(line.prefix(3))))
        let threeOnALine = [Point2(x: 0, y: 0), Point2(x: 1, y: 0), Point2(x: 2, y: 0), Point2(x: 0, y: 1)]
        let square = [Point2(x: 0, y: 0), Point2(x: 1, y: 0), Point2(x: 1, y: 1), Point2(x: 0, y: 1)]
        XCTAssertNil(Homography.fit(image: threeOnALine, court: square))
        XCTAssertNil(Homography(m: [1, 2, 3]))
        XCTAssertNotNil(Homography(m: [1, 0, 0, 0, 1, 0, 0, 0, 1]))
    }

    /// A pinhole camera, its homography built from the geometry and not from the code under test.
    func testHorizon() throws {
        for (eye, target) in [((-6.0, 0.0, 2.0), (12.0, 5.5)), ((-6.0, 11.0, 3.0), (12.0, 5.5)), ((12.0, -8.0, 4.0), (12.0, 5.5)),
                              ((30.0, 5.0, 2.5), (12.0, 5.5))] {
            // Court axes with z down, so that x, y, z is right-handed, like the image axes with y down.
            typealias V = (x: Double, y: Double, z: Double)
            func dot(_ a: V, _ b: V) -> Double { a.x * b.x + a.y * b.y + a.z * b.z }
            func cross(_ a: V, _ b: V) -> V { (a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x) }
            func unit(_ a: V) -> V { let n = dot(a, a).squareRoot(); return (a.x / n, a.y / n, a.z / n) }
            let forward = unit((target.0 - eye.0, target.1 - eye.1, eye.2))
            let right = unit(cross((0, 0, 1), forward))
            let down = cross(forward, right)
            func see(_ p: Point2) -> (image: Point2, depth: Double) {
                let d: V = (p.x - eye.0, p.y - eye.1, eye.2)
                let depth = dot(d, forward)
                return (Point2(x: 960 + 1400 * dot(d, right) / depth, y: 540 + 1400 * dot(d, down) / depth), depth)
            }
            let front = Court.points.map(\.position).filter { see($0).depth > 0.5 }
            let map = try XCTUnwrap(Homography.fit(image: front.map { see($0).image }, court: front))
            let copy = try XCTUnwrap(Homography(m: map.m.map { $0 * -3 }), "the factor of a homography is free")
            var behind = 0
            for x in stride(from: -20.0, through: 45, by: 2.5) {
                for y in stride(from: -20.0, through: 30, by: 2.5) {
                    let point = Point2(x: x, y: y)
                    let (image, depth) = see(point)
                    guard abs(depth) > 0.01 else { continue }
                    if depth < 0 { behind += 1 }
                    for homography in [map, copy] {
                        XCTAssertEqual(homography.isInFront(court: point), depth > 0, "\(eye) \(point)")
                        XCTAssertEqual(homography.isBelowHorizon(image: image), depth > 0, "\(eye) \(point)")
                    }
                }
            }
            XCTAssertGreaterThan(behind, 20)
            XCTAssertFalse(map.isBelowHorizon(image: Point2(x: 960, y: -5000)))
        }
    }

    func testOnsetsAreSingleSoundsAndRestartAfterAQuarterSecond() {
        let rate = 48_000.0
        var random = SplitMix64(seed: 3)
        var sound = (0..<Int(rate * 5)).map { _ in Float(random.next() % 1000) / 1_000_000 }
        // 1.10 is an echo of 1.00; 1.40 is a sound of its own, too close for the 0.8 s of the stroke detector.
        for (time, level) in [(1.0, 0.8), (1.1, 0.3), (1.4, 0.5), (4.0, 0.6)] {
            for i in 0..<200 { sound[Int(time * rate) + i] = Float(level) }
        }
        let onsets = ClapFinder.onsets(samples: sound, sampleRate: rate, startTime: 50)
        XCTAssertEqual(onsets.count, 3)
        for (found, expected) in zip(onsets, [51.0, 51.4, 54.0]) { XCTAssertEqual(found, expected, accuracy: 0.005) }
        XCTAssertEqual(ClapFinder.audio(samples: sound, sampleRate: rate, startTime: 50), [])
        XCTAssertEqual(ClapFinder.onsets(samples: [Float](repeating: 0, count: 48_000), sampleRate: rate, startTime: 0), [])
    }

    func testUsualRange() throws {
        let history = [0.60, 0.62, 0.58, 0.61, 0.59, 0.60, 0.62, 0.58, 0.61, 0.59]
        XCTAssertNil(SessionSummary.usualRange(noise: 0, history: Array(history.prefix(9))))
        let narrow = try XCTUnwrap(SessionSummary.usualRange(noise: 0, history: history))
        XCTAssertEqual(narrow.low, 0.6 - 0.044478, accuracy: 1e-9)
        XCTAssertEqual(narrow.high, 0.6 + 0.044478, accuracy: 1e-9)
        let wide = try XCTUnwrap(SessionSummary.usualRange(noise: 0.05, history: history))
        XCTAssertEqual(wide.low, 0.5, accuracy: 1e-9)
        let top = try XCTUnwrap(SessionSummary.usualRateRange(n: 30, earlier: (0..<10).map { _ in (0.95, 40) }))
        XCTAssertEqual(top.high, 1, "a share cannot pass 100%")
        XCTAssertEqual(top.low, 0.738, accuracy: 0.001, "wider below than above, near 100%")
        XCTAssertNil(SessionSummary.usualRateRange(n: 29, earlier: (0..<10).map { _ in (0.95, 40) }))
        let now = SwingSpread(n: 50, median: 1000, q1: 900, q3: 1100)
        let swing = try XCTUnwrap(SessionSummary.usualSwingRange(now, earlier: (0..<10).map { _ in now }))
        XCTAssertEqual((swing.low + swing.high) / 2, 1000, accuracy: 1e-9)
        XCTAssertNil(SessionSummary.usualSwingRange(now, earlier: [now]))
    }

    func testPositionBetweenSightings() {
        let t = [0, 0.5, 1, 5]
        let points = t.map { Point2(x: 2 * $0, y: 1) }
        XCTAssertEqual(TrackSmoother.position(at: 0.25, t: t, points: points), Point2(x: 0.5, y: 1))
        XCTAssertEqual(TrackSmoother.position(at: 5, t: t, points: points), Point2(x: 10, y: 1))
        XCTAssertNil(TrackSmoother.position(at: 3, t: t, points: points))
        XCTAssertNil(TrackSmoother.position(at: 5.1, t: t, points: points))
        XCTAssertNil(TrackSmoother.position(at: 0, t: [], points: []))
    }

    func testCourt() {
        XCTAssertEqual(Court.points.count, 21)
        XCTAssertEqual(Court.lines.count, 10)
        XCTAssertEqual(Court.depth(x: -1.5), 1.5)
        XCTAssertEqual(Court.depth(x: 24.77), 1, accuracy: 1e-9)
        XCTAssertLessThan(Court.depth(x: 5), 0)
    }

    func testTrackerFollowsLosesAndIsFoundAgain() {
        var tracker = PlayerTracker()
        XCTAssertTrue(tracker.isLost)
        XCTAssertNil(tracker.update(t: 0, candidates: [Point2(x: 1, y: 1)]), "nobody has said whom to follow")
        tracker.reset(to: Point2(x: 0, y: 5), t: 0)
        let opponent = Point2(x: 23, y: 5)
        for step in 1...20 {
            let own = Point2(x: 0, y: 5 + Double(step) * 0.1)
            XCTAssertEqual(tracker.update(t: Double(step) / 10, candidates: [opponent, own]), own)
        }
        XCTAssertNil(tracker.update(t: 2.5, candidates: [opponent]))
        XCTAssertFalse(tracker.isLost, "half a second is still within reach")
        XCTAssertNotNil(tracker.update(t: 2.9, candidates: [opponent, Point2(x: 0.1, y: 7.8)]))
        XCTAssertNil(tracker.update(t: 4.0, candidates: [Point2(x: 0.1, y: 7.9)]))
        XCTAssertTrue(tracker.isLost)
        XCTAssertNil(tracker.update(t: 4.1, candidates: [Point2(x: 0.1, y: 7.9)]), "stays lost until someone points at the player")
        tracker.reset(to: Point2(x: 23, y: 3), t: 5)
        XCTAssertFalse(tracker.isLost)
        XCTAssertEqual(tracker.update(t: 5.1, candidates: [Point2(x: 23, y: 3.1)]), Point2(x: 23, y: 3.1))
    }

    func testSmootherEdgesAndMovement() {
        XCTAssertEqual(TrackSmoother.smooth(t: [], points: []), [])
        XCTAssertEqual(TrackSmoother.smooth(t: [1], points: [Point2(x: 2, y: 3)]), [Point2(x: 2, y: 3)])
        let t = [0, 0.5, 1, 5, 5.5]
        let points = t.map { Point2(x: $0, y: 0) }
        XCTAssertNil(TrackSmoother.runSpeed(at: 3, t: t, points: points))
        XCTAssertEqual(TrackSmoother.runSpeed(at: 1, t: t, points: points) ?? 0, 1, accuracy: 1e-9)
        XCTAssertEqual(TrackSmoother.movement(0.99), .standing)
        XCTAssertEqual(TrackSmoother.movement(1), .between)
        XCTAssertEqual(TrackSmoother.movement(2), .running)
    }

    func testFramePlan() {
        let plan = FrameSampler.plan(duration: 10, strokes: [3, 3.2, 9.9])
        XCTAssertEqual(plan.map(\.time), plan.map(\.time).sorted())
        XCTAssertEqual(Set(plan.map { Int(($0.time * 30).rounded()) }).count, plan.count)
        XCTAssertEqual(plan.filter { $0.level == 2 }.count, 37 + 18)
        XCTAssertLessThan(plan.last?.time ?? 99, 10)
        XCTAssertEqual(FrameSampler.plan(duration: 2, strokes: []).map(\.time), [0, 0.5, 1, 1.5])
        XCTAssertEqual(FrameSampler.retry(after: 9.55, duration: 10).count, 4)
    }

    func testShotTable() {
        let session = SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right)
        func stroke(_ id: String, _ t: Double, _ kind: StrokeKind) -> StrokeEvent {
            StrokeEvent(eventID: id, tWatch: t + 100, tVideo: t, peakDPS: 900, kind: kind, confidence: 0.9)
        }
        let strokes = [stroke("late", 90, .forehand), stroke("a", 5, .backhand), stroke("b", 6, .forehand),
                       stroke("c", 7, .forehand), stroke("d", 8, .none)]
        let labels = [StrokeLabel(eventID: "a", tWatch: 105, kind: .backhand, author: "x", updatedAt: 1),
                      StrokeLabel(eventID: "a", tWatch: 105, kind: .forehand, author: "x", updatedAt: 2),
                      StrokeLabel(eventID: "b", tWatch: 106, kind: .forehand, deleted: true, author: "x", updatedAt: 1),
                      StrokeLabel(eventID: "c", tWatch: 107, kind: .none, author: "x", updatedAt: 1)]
        let positions = (0...200).map { i -> PositionRecord in
            let t = Double(i) / 10
            return PositionRecord(tVideo: t, point: Point2(x: -1, y: 3 * t))
        }
        let rows = ShotTable.build(session: session, strokes: strokes, labels: labels,
                                   outcomes: [OutcomeRecord(eventID: "a", tWatch: 105, outcome: .net)], positions: positions, startT: 45)
        XCTAssertEqual(rows.map(\.eventID), ["a", "late"])
        XCTAssertEqual(rows[0].kind, .forehand)
        XCTAssertEqual(rows[0].outcome, .net)
        XCTAssertEqual(rows[0].minute, 1, accuracy: 1e-9)
        XCTAssertEqual(rows[0].depthM ?? 0, 1, accuracy: 1e-6)
        XCTAssertEqual(rows[0].runMPS ?? 0, 3, accuracy: 0.05)
        XCTAssertNil(rows[1].runMPS)
        XCTAssertNil(rows[1].depthM)
    }

    /// One pixel is many centimetres there, so standing still looks like running.
    func testRunningIsUnknownBeyondTheNet() {
        let positions = (0...100).map { PositionRecord(tVideo: Double($0) / 10, point: Point2(x: 24.8, y: Double($0) / 5)) }
        let stroke = StrokeEvent(eventID: "a", tWatch: 5, tVideo: 5, peakDPS: 900, kind: .forehand, confidence: 1)
        let rows = ShotTable.build(session: SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right), strokes: [stroke], labels: [],
                                   outcomes: [], positions: positions, startT: 0)
        XCTAssertNil(rows[0].runMPS)
        XCTAssertEqual(rows[0].depthM ?? 0, 1.03, accuracy: 0.01)
    }

    func testClapsThroughWind() {
        let (rate, claps) = (8000.0, [1.0, 1.5, 2.7])
        let samples = (0..<Int(6 * rate)).map { index -> Float in
            let t = Double(index) / rate
            let turn = 2 * Double.pi * t
            let gust = 0.4 * sin(12 * turn) * sin(0.3 * turn)
            guard let clap = claps.last(where: { $0 <= t }) else { return Float(gust) }
            let fading = 0.3 * exp((clap - t) / 0.01)
            return Float(gust + fading * sin(2500 * turn))
        }
        let found = ClapFinder.audio(samples: samples, sampleRate: rate, startTime: 0)
        XCTAssertEqual(found.count, 1)
        for (time, expected) in zip(found.first ?? [], claps) { XCTAssertEqual(time, expected, accuracy: 0.01) }
    }

    /// Two people of the same half pass each other: nobody can tell from boxes alone who is who.
    func testCrossingIsDoubtful() {
        var tracker = PlayerTracker()
        tracker.reset(to: Point2(x: 0, y: 2), t: 0, among: [Point2(x: 0, y: 8)])
        var doubts = 0
        for step in 1...40 {
            let t = Double(step) / 10
            tracker.update(t: t, candidates: [Point2(x: 0, y: 2 + 1.5 * t), Point2(x: 0, y: 8 - 1.5 * t)])
            if tracker.isDoubtful { doubts += 1 }
        }
        XCTAssertGreaterThan(doubts, 0)
        XCTAssertFalse(tracker.isDoubtful, "apart again")
    }

    /// Somebody runs past half a metre away and is missed just there: known again without asking.
    func testAShortDoubtSettlesItself() {
        var tracker = PlayerTracker()
        let own = Point2(x: 0, y: 4)
        tracker.reset(to: own, t: 0, among: [Point2(x: -3, y: 4.5)])
        var doubts = 0
        for step in 1...20 {
            let t = Double(step) / 10, other = Point2(x: 3 * t - 3, y: 4.5)
            XCTAssertEqual(tracker.update(t: t, candidates: step == 10 ? [own] : [other, own]), own)
            XCTAssertFalse(tracker.isMixedUp)
            if tracker.isDoubtful { doubts += 1 }
        }
        XCTAssertGreaterThan(doubts, 0)
        XCTAssertFalse(tracker.isDoubtful)
    }

    /// The other one stays away, so the one in sight may be either.
    func testADoubtThatLastsIsAMixUp() {
        var tracker = PlayerTracker()
        tracker.reset(to: Point2(x: 0, y: 4), t: 0, among: [Point2(x: 0, y: 4.6)])
        var isMixedUp = false
        for step in 1...15 {
            tracker.update(t: Double(step) / 10, candidates: [Point2(x: 0, y: 4.3)])
            isMixedUp = isMixedUp || tracker.isMixedUp
        }
        XCTAssertTrue(isMixedUp)
        XCTAssertFalse(tracker.isLost, "the likelier one is followed on")
    }

    func testSomebodyElseIsNotTakenForThePlayer() {
        var tracker = PlayerTracker()
        tracker.reset(to: Point2(x: 0, y: 2), t: 0, among: [Point2(x: 0, y: 5)])
        XCTAssertEqual(tracker.update(t: 0.5, candidates: [Point2(x: 0, y: 2.1), Point2(x: 0, y: 4.5)]), Point2(x: 0, y: 2.1))
        XCTAssertEqual(tracker.bystanders, [Point2(x: 0, y: 4.5)])
        // The player is not detected, and the other one stands where the player could just about be.
        XCTAssertNil(tracker.update(t: 1.0, candidates: [Point2(x: 0, y: 4)]))
        XCTAssertEqual(tracker.update(t: 1.4, candidates: [Point2(x: 0, y: 3.8), Point2(x: 0, y: 2.2)]), Point2(x: 0, y: 2.2))
    }

    func testResultsFollowAStrokeThatGotANewID() {
        let session = SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right)
        let strokes = [100.0, 101, 102, 103].enumerated().map {
            StrokeEvent(eventID: "new\($0)", tWatch: $1, tVideo: nil, peakDPS: 900, kind: .forehand, confidence: 1)
        }
        let outcomes = [OutcomeRecord(eventID: "old0", tWatch: 100.2, outcome: .net), OutcomeRecord(eventID: "old1", tWatch: 100.1, outcome: .in),
                        OutcomeRecord(eventID: "new1", tWatch: 101, outcome: .out), OutcomeRecord(eventID: "old2", tWatch: 101.05, outcome: .in),
                        OutcomeRecord(eventID: "old3", tWatch: 102.3, outcome: .in), OutcomeRecord(eventID: "old4", tWatch: nil, outcome: .in)]
        let rows = ShotTable.build(session: session, strokes: strokes, labels: [], outcomes: outcomes, positions: [], startT: 100)
        XCTAssertEqual(rows.map(\.outcome), [.in, .out, nil, nil])
    }

    func testManualStrokeTakesItsSpeedFromTheMotion() {
        var samples = motion((0...300).map { Double($0) / 100 })
        samples[160].gyro = Vec3(x: 0, y: 10, z: 0)
        let label = StrokeLabel(eventID: "m", tWatch: 1.5, kind: .forehand, author: "x")
        let stroke = StrokeEvent.manual(label, samples: samples, sync: SyncRecord(a: 1, b: 2, status: .ok))
        XCTAssertEqual(stroke.peakDPS, 10 * 180 / .pi, accuracy: 1e-6)
        XCTAssertEqual(stroke.tVideo, 3.5)
        XCTAssertNil(StrokeEvent.manual(label, samples: samples, sync: SyncRecord(a: 1, b: 2, status: .failed)).tVideo)
    }

    func testMissAnalysisWithNothing() {
        let report = MissAnalysis.run([])
        XCTAssertEqual(report.verdict, .notEnough)
        XCTAssertEqual(report.n, 0)
        XCTAssertNil(report.coefficient)
    }

    /// Made-up shots of one session; `chance` is the percentage of misses.
    private func shots(_ session: String, _ count: Int = 140, seed: UInt64, run: (Int) -> Double = { $0 % 2 == 0 ? 0.5 : 3 },
                       chance: (_ minute: Double, _ isRunning: Bool) -> Double) -> [ShotRow] {
        var random = SplitMix64(seed: seed)
        return (0..<count).map { i in
            let minute = Double(i) / 2
            let miss = Double(random.next() % 100) < chance(minute, run(i) >= 2)
            return ShotRow(eventID: "\(i)", sessionID: session, kind: .forehand, swingDPS: 900 + Double(random.next() % 300),
                           runMPS: run(i), depthM: Double(random.next() % 200) / 100, minute: minute, outcome: miss ? .out : .in)
        }
    }

    private func tiring(_ sessions: Int) -> [ShotRow] {
        (0..<sessions).flatMap { shots("s\($0)", seed: UInt64($0) + 5) { minute, _ in 20 + minute * 0.8 } }
    }

    func testStudentQuantiles() {
        // Printed tables, two-sided.
        for (alpha, freedom, expected) in [(0.05, 1.0, 12.706), (0.05, 2, 4.303), (0.05, 3, 3.182), (0.01, 4, 4.604), (0.05, 30, 2.042)] {
            XCTAssertEqual(StudentT.quantile(twoSided: alpha, freedom: freedom), expected, accuracy: 6e-4)
        }
    }

    func testStudentTails() {
        // One and two degrees of freedom have a closed form; a freedom in between lies between them.
        for t in [0.01, 0.7, 3, 40, 5000] {
            let (one, two) = (1 - 2 / Double.pi * atan(t), 1 - t / (2 + t * t).squareRoot())
            XCTAssertEqual(StudentT.tail(t, freedom: 1), one, accuracy: 1e-12)
            XCTAssertEqual(StudentT.tail(t, freedom: 2), two, accuracy: 1e-12)
            XCTAssertTrue((two...one).contains(StudentT.tail(t, freedom: 1.5)))
        }
        XCTAssertEqual(StudentT.tail(0, freedom: 3), 1)
        XCTAssertEqual(StudentT.tail(.infinity, freedom: 3), 0)
    }

    /// With only the intercept and one 0/1 column the likelihood is a product of two binomials, so the interval can be
    /// found by a plain grid search that shares nothing with the model.
    func testProfileIntervalAgainstDirectSearch() throws {
        let (missA, nA, missB, nB) = (12, 60, 30, 80)
        let design = (0..<nA).map { _ in [1.0, 0] } + (0..<nB).map { _ in [1.0, 1] }
        // Five sessions that miss alike, so only chance is left: t with four degrees of freedom.
        let groups = (0..<nA).map { $0 % 5 } + (0..<nB).map { $0 % 5 }
        let model = try XCTUnwrap(LogisticModel(design, (0..<nA).map { $0 < missA } + (0..<nB).map { $0 < missB }))
        let interval = try XCTUnwrap(model.interval(1, groups: groups))
        let cutoff = pow(StudentT.quantile(twoSided: TennisConfig.missLookAlpha, freedom: 4), 2)
        func logit(_ p: Double) -> Double { log(p / (1 - p)) }
        XCTAssertEqual(interval.coefficient, logit(30.0 / 80) - logit(12.0 / 60), accuracy: 1e-5)

        func value(_ a: Double, _ b: Double) -> Double {
            Double(missA) * a - Double(nA) * log(1 + exp(a)) + Double(missB) * (a + b) - Double(nB) * log(1 + exp(a + b))
        }
        func profile(_ b: Double) -> Double {
            var (low, high) = (-8.0, 8.0)
            for _ in 0..<200 {
                let (x, y) = (low + (high - low) / 3, high - (high - low) / 3)
                if value(x, b) < value(y, b) { low = x } else { high = y }
            }
            return value(low, b)
        }
        let top = profile(interval.coefficient)
        for end in [interval.low, interval.high] {
            XCTAssertEqual(2 * (top - profile(try XCTUnwrap(end))), cutoff, accuracy: 1e-4)
        }
        XCTAssertLessThan(try XCTUnwrap(interval.low), interval.coefficient)
        XCTAssertGreaterThan(try XCTUnwrap(interval.high), interval.coefficient)
    }

    /// Missing every ball on the run is the clearest effect there is; the interval must not hide it.
    func testMissAnalysisWhenOneGroupAlwaysMisses() throws {
        let rows = (0..<4).flatMap { shots("s\($0)", seed: UInt64($0)) { _, running in running ? 100 : 30 } }
        let report = MissAnalysis.run(rows)
        XCTAssertEqual(report.verdict, .moreMisses)
        XCTAssertGreaterThan(try XCTUnwrap(report.ciLow), 0)
        XCTAssertNil(report.ciHigh)
        XCTAssertEqual(try XCTUnwrap(report.runningRate), 1, accuracy: 1e-3)
        let standing = rows.filter { ($0.runMPS ?? 0) < 1 }
        let share = Double(standing.filter { $0.outcome != .in }.count) / Double(standing.count)
        XCTAssertEqual(try XCTUnwrap(report.standingRate), share, accuracy: 0.02)

        let opposite = MissAnalysis.run((0..<4).flatMap { shots("s\($0)", seed: UInt64($0)) { _, running in running ? 0 : 60 } })
        XCTAssertEqual(opposite.verdict, .fewerMisses)
        XCTAssertNil(opposite.ciLow)
        XCTAssertLessThan(try XCTUnwrap(opposite.ciHigh), 0)
        XCTAssertNil(opposite.saved)
    }

    func testMissAnalysisDropsSessionsWithOneGroup() {
        let good = (0..<4).flatMap { shots("s\($0)", seed: UInt64($0) + 3) { _, _ in 40 } }
        let onlyRunning = shots("a", 200, seed: 9, run: { _ in 3 }) { _, _ in 90 }
        let report = MissAnalysis.run(good + onlyRunning)
        XCTAssertEqual(report, { var r = MissAnalysis.run(good); r.droppedSessions = 1; r.recordedCount = 760; return r }())
        XCTAssertEqual(report.n, 560)
        XCTAssertEqual(report.sessions, 4)
        let onlyStanding = shots("b", 200, seed: 9, run: { _ in 0 }) { _, _ in 10 }
        XCTAssertEqual(MissAnalysis.run(onlyRunning + onlyStanding).verdict, .notEnough)
    }

    func testMissRatesOnlyWithAConclusion() {
        let report = MissAnalysis.run((0..<4).flatMap { shots("s\($0)", seed: UInt64($0) + 3) { _, _ in 40 } })
        XCTAssertEqual(report.verdict, .noDifferenceSeen)
        XCTAssertNotNil(report.coefficient)
        XCTAssertNotNil(report.ciLow)
        XCTAssertNil(report.runningRate)
        XCTAssertNil(report.standingRate)
        XCTAssertNil(report.saved)
    }

    /// The effect of running is not the same on every stroke, so the sum over running strokes is not count × mean difference.
    func testSavedIsSummedOverRunningStrokes() throws {
        let report = MissAnalysis.run((0..<2).flatMap { (day: Int) -> [ShotRow] in
            shots("a\(day)", seed: UInt64(day)) { _, r in r ? 95 : 60 }
                + shots("b\(day)", 300, seed: UInt64(day) + 2, run: { $0 % 10 == 0 ? 3 : 0.5 }) { _, r in r ? 60 : 10 }
        })
        XCTAssertEqual(report.verdict, .moreMisses)
        let naive = Double(report.runningCount) * (try XCTUnwrap(report.runningRate) - (try XCTUnwrap(report.standingRate)))
        XCTAssertGreaterThan(abs(try XCTUnwrap(report.saved) - naive), 0.5)
        XCTAssertLessThan(try XCTUnwrap(report.saved), Double(report.runningCount))
    }

    func testFatigue() throws {
        let tired = MissAnalysis.fatigue(tiring(4))
        XCTAssertEqual(tired.verdict, .moreMisses)
        XCTAssertEqual(tired.n, 560)
        XCTAssertEqual(tired.sessions, 4)
        XCTAssertGreaterThan(try XCTUnwrap(tired.ciLow), 0)
        XCTAssertEqual(MissAnalysis.fatigue(tiring(3)), FatigueReport(verdict: .notEnough, n: 420, sessions: 3, available: 420))
        XCTAssertEqual(MissAnalysis.run(tiring(3)).verdict, .notEnough)
        XCTAssertEqual(MissAnalysis.fatigue([]), FatigueReport(verdict: .notEnough, n: 0, sessions: 0, nextLook: 240))
        var unsure = tiring(4)
        for i in 0..<20 { for session in 0..<4 { unsure[session * 140 + i].outcome = .unsure } }
        XCTAssertEqual(MissAnalysis.fatigue(unsure).verdict, .tooManyUnsure)
        XCTAssertNil(MissAnalysis.fatigue(unsure).coefficient)
    }

    func testFatigueChoosesTheDrill() {
        func session(_ id: String, _ drill: String?, _ count: Int = 100, run: @escaping (Int) -> Double = { $0 % 2 == 0 ? 0.5 : 3 }) -> (info: SessionInfo, rows: [ShotRow]) {
            (SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right, drill: drill),
             shots(id, count, seed: UInt64(id.count), run: run) { minute, _ in 20 + minute })
        }
        // "serve" has more sessions, but only one of them is usable.
        let serve = [session("a", "serve"), session("b", "serve", run: { _ in 3 }), session("c", "serve", run: { _ in 3 }),
                     session("d", "serve", run: { _ in 3 })]
        let rally = [session("e", "rally"), session("f", " rally\n"), session("g", "rally")]
        let none = [session("h", nil, 900), session("i", "  ", 900)]
        let report = MissAnalysis.fatigue(sessions: none + serve + rally)
        XCTAssertEqual(report.drill, "rally")
        XCTAssertEqual(report.sessions, 3)
        XCTAssertEqual(report.n, 300)
        let bigger = [session("j", "cross", 120), session("k", "cross", 120), session("l", "cross", 120)]
        XCTAssertEqual(MissAnalysis.fatigue(sessions: rally + bigger).drill, "cross")
        XCTAssertEqual(MissAnalysis.fatigue(sessions: none), FatigueReport(verdict: .notEnough, n: 0, sessions: 0))
    }

    // MARK: - Trials and earlier sessions

    private func trialSession(_ id: String, _ started: String, blocks: [(id: String, arm: String, outcomes: [ShotOutcome?])],
                              planned: Int, trial: String? = "t") -> TrialSession {
        var session = TrialSession(info: SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right, startedAt: started),
                                   blocks: [], strokes: [], rows: [])
        for (b, block) in blocks.enumerated() {
            let start = Double(b) * 100
            session.blocks.append(BlockRecord(blockID: block.id, trialID: trial, startT: start, endT: start + 50, drill: "d",
                                              arm: block.arm, plannedStrokes: 10, plannedBlocks: planned))
            // The last stroke falls between two blocks and must not count.
            for (i, outcome) in (block.outcomes + [nil]).enumerated() {
                let event = "\(b)-\(i)"
                let t = i == block.outcomes.count ? start + 60 : start + Double(i)
                session.strokes.append(StrokeEvent(eventID: event, tWatch: t, tVideo: t, peakDPS: 900, kind: .forehand, confidence: 1))
                session.rows.append(ShotRow(eventID: event, sessionID: id, kind: .forehand, swingDPS: 900, runMPS: nil, depthM: nil,
                                            minute: 0, outcome: outcome))
            }
        }
        return session
    }

    func testTalliesTakeTheLastRecordAndOnlyFinishedBlocks() {
        let first = trialSession("s1", "2026-01-01T10:00:00Z", blocks: [
            ("b1", "old", [.in, .net]), ("b2", "new", [.in, nil, nil]), ("b3", "new", [.unsure, .unsure]), ("b4", "old", [])
        ], planned: 4)
        let second = trialSession("s2", "2026-01-02T10:00:00Z", blocks: [("b1", "old", [.in, .in, .unsure])], planned: 4)
        let other = trialSession("s3", "2026-01-03T10:00:00Z", blocks: [("x", "old", [.in])], planned: 1, trial: nil)
        // The order of the argument must not matter.
        let tallies = TrialAnalysis.tallies([other, second, first])
        XCTAssertEqual(tallies, [TrialTally(trialID: "t", plannedBlocks: 4, playedBlocks: 4,
                                            finished: [TrialBlock(arm: "old", in: 2, total: 2)], unrecorded: ["s1": ["1-1", "1-2"]], void: ["b3", "b4"])])
        XCTAssertFalse(tallies[0].isComplete)
    }

    func testTrialGivesNoVerdictBeforeTheLastPlannedBlock() {
        func tally(_ played: Int) -> TrialTally? {
            let blocks = (0..<played).map { (id: "b\($0)", arm: $0 % 2 == 0 ? "old" : "new",
                                             outcomes: [ShotOutcome?](repeating: $0 % 2 == 0 ? .out : .in, count: 5) + [.in, .out]) }
            return TrialAnalysis.tallies([trialSession("s", "2026-01-01T10:00:00Z", blocks: blocks, planned: 30)]).first
        }
        let early = TrialAnalysis.run(tally(29)!, seed: 1)
        XCTAssertEqual(early.verdict, .notEnough, "14 blocks each way would do, but 30 were planned")
        XCTAssertNil(early.diff)
        XCTAssertNil(early.p)
        XCTAssertEqual(early.oldBlocks, 15)
        XCTAssertEqual(TrialAnalysis.run(tally(30)!, seed: 1).verdict, .works)
    }

    func testUnusual() {
        let history = [0.60, 0.62, 0.58, 0.61, 0.59, 0.60, 0.62, 0.58, 0.61, 0.59]
        XCTAssertEqual(SessionSummary.unusual(value: 0.9, noise: 0, history: Array(history.prefix(9))), .notEnough)
        // MAD 0.01: allowed 0.0445 without noise, 0.10 with it.
        XCTAssertEqual(SessionSummary.unusual(value: 0.65, noise: 0, history: history), .high)
        XCTAssertEqual(SessionSummary.unusual(value: 0.55, noise: 0, history: history), .low)
        XCTAssertEqual(SessionSummary.unusual(value: 0.64, noise: 0, history: history), .usual)
        XCTAssertEqual(SessionSummary.unusual(value: 0.69, noise: 0.05, history: history), .usual)
        XCTAssertEqual(SessionSummary.unusual(value: 0.71, noise: 0.05, history: history), .high)

        XCTAssertEqual(SessionSummary.rateNoise(history: history, n: 40, earlier: 200), (0.24 * (1.0 / 40 + 1.0 / 200)).squareRoot(), accuracy: 1e-12)
        XCTAssertEqual(SessionSummary.rateNoise(history: [1], n: 100, earlier: 100), (0.0099 * 0.02).squareRoot(), accuracy: 1e-12)
        let spread = SwingSpread(n: 50, median: 1000, q1: 900, q3: 1034.9)
        XCTAssertEqual(SessionSummary.swingNoise(spread, earlier: 200), 125.33 * (0.025).squareRoot(), accuracy: 1e-9)
    }

    func testUnusualNeedsThirtyStrokesEverywhere() {
        let earlier = (0..<10).map { _ in (value: 0.6, n: 100) }
        XCTAssertEqual(SessionSummary.unusualRate((0.2, 30), earlier: earlier), .low)
        XCTAssertEqual(SessionSummary.unusualRate((0.2, 29), earlier: earlier), .notEnough)
        XCTAssertEqual(SessionSummary.unusualRate((0.2, 100), earlier: Array(earlier.prefix(9)) + [(0.6, 29)]), .notEnough)
        XCTAssertEqual(SessionSummary.unusualRate((0.5, 30), earlier: earlier), .usual, "one ball in ten is within chance here")
        func swing(_ median: Double, _ n: Int = 50) -> SwingSpread { SwingSpread(n: n, median: median, q1: median - 100, q3: median + 100) }
        let swings = [1000, 1010, 990, 1005, 995, 1000, 1010, 990, 1005, 995].map { swing($0) }
        XCTAssertEqual(SessionSummary.unusualSwing(swing(1200), earlier: swings), .high)
        XCTAssertEqual(SessionSummary.unusualSwing(swing(1030), earlier: swings), .usual)
        XCTAssertEqual(SessionSummary.unusualSwing(swing(1200, 20), earlier: swings), .notEnough)
    }

    func testTrialPlanIsBalancedAndRepeatable() {
        for seed in UInt64(0)..<50 {
            let plan = TrialPlan.make(blocksPerArm: 13, seed: seed)
            XCTAssertEqual(plan.count, 26)
            XCTAssertEqual(plan.filter { $0 == "old" }.count, 13)
            XCTAssertEqual(plan.filter { $0 == "new" }.count, 13)
            XCTAssertEqual(plan, TrialPlan.make(blocksPerArm: 13, seed: seed))
        }
        XCTAssertGreaterThan(Set((UInt64(0)..<50).map { TrialPlan.make(blocksPerArm: 13, seed: $0) }).count, 45)
        let first = (UInt64(0)..<2000).filter { TrialPlan.make(blocksPerArm: 13, seed: $0)[0] == "new" }.count
        XCTAssertEqual(Double(first) / 2000, 0.5, accuracy: 0.05)
        XCTAssertEqual(TrialPlan.make(blocksPerArm: 0, seed: 1), [])
    }

    func testTrialHidesTheDifferenceUntilThereAreEnoughBlocks() {
        let blocks = (0..<24).map { TrialBlock(arm: $0 % 2 == 0 ? "old" : "new", in: 5, total: 10) }
        let report = TrialAnalysis.run(blocks, seed: 1)
        XCTAssertEqual(report.verdict, .notEnough)
        XCTAssertNil(report.diff)
        XCTAssertEqual(report.oldBlocks, 12)
    }

    func testChanceShowsTheShufflesBehindTheVerdict() throws {
        let landed = [8, 7, 9, 8, 6, 8, 9, 7, 8, 9, 7, 8, 7, 6, 5, 7, 6, 8, 4, 6, 7, 5, 6, 7, 5, 7]
        let blocks = landed.enumerated().map { TrialBlock(arm: $0.offset < 13 ? "new" : "old", in: $0.element, total: 10) }
        let result = TrialAnalysis.compare(blocks, seed: 7)
        let (chance, observed) = (try XCTUnwrap(result.chance), try XCTUnwrap(result.report.diff))
        XCTAssertEqual(result.report, TrialAnalysis.run(blocks, seed: 7))
        XCTAssertEqual(chance.counts.reduce(0, +), TennisConfig.trialPermutations)
        XCTAssertLessThanOrEqual(chance.counts.count, TrialChance.maxColumns)
        // The columns as far out as the trial itself hold exactly the shuffles that `p` counts.
        let extreme = chance.counts.indices.filter { abs(chance.difference($0)) >= abs(observed) - 1e-9 }.reduce(0) { $0 + chance.counts[$1] }
        XCTAssertEqual(Double(extreme + 1) / Double(TennisConfig.trialPermutations + 1), try XCTUnwrap(result.report.p), accuracy: 1e-12)
        XCTAssertNil(TrialAnalysis.compare(Array(blocks.prefix(20)), seed: 7).chance)
    }

    func testChanceOfEqualBlocksIsOneColumn() throws {
        let blocks = (0..<26).map { TrialBlock(arm: $0 % 2 == 0 ? "old" : "new", in: 5, total: 10) }
        XCTAssertEqual(try XCTUnwrap(TrialAnalysis.compare(blocks, seed: 1).chance).counts, [TennisConfig.trialPermutations])
    }

    func testSummary() {
        let rows = (0..<31).map {
            ShotRow(eventID: "\($0)", sessionID: "s", kind: .forehand, swingDPS: Double($0), runMPS: nil, depthM: nil,
                    minute: 0, outcome: nil)
        }
        XCTAssertEqual(SessionSummary.swing(rows), SwingSpread(n: 31, median: 15, q1: 7.5, q3: 22.5))
        XCTAssertNil(SessionSummary.swing(Array(rows.prefix(29))))
        XCTAssertEqual(SessionSummary.counts(rows), [.forehand: 31])
    }
}
