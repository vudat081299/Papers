import Foundation
import XCTest
@testable import TennisCore

/// Answers computed by the Python side.
final class FixtureTests: XCTestCase {
    private func load<T: Decodable>(_ type: T.Type, _ name: String) throws -> T { try Fixtures.load(type, name) }

    private func assertClose(_ value: Double?, _ expected: Double?, _ accuracy: Double = 1e-6, _ message: String,
                             line: UInt = #line) {
        switch (value, expected) {
        case (nil, nil): break
        case let (value?, expected?): XCTAssertEqual(value, expected, accuracy: accuracy, message, line: line)
        default: XCTFail("\(message): got \(String(describing: value)), expected \(String(describing: expected))", line: line)
        }
    }

    private func assertClose(_ value: [[Double]], _ expected: [[Double]], _ message: String, line: UInt = #line) {
        XCTAssertEqual(value.map(\.count), expected.map(\.count), message, line: line)
        for (a, b) in zip(value.joined(), expected.joined()) { XCTAssertEqual(a, b, accuracy: 1e-6, message, line: line) }
    }

    private func assertClose(_ value: Point2, _ expected: Point2, _ message: String, line: UInt = #line) {
        XCTAssertEqual(value.x, expected.x, accuracy: 1e-6, message, line: line)
        XCTAssertEqual(value.y, expected.y, accuracy: 1e-6, message, line: line)
    }

    func testMotion() throws {
        struct Fixture: Decodable { let samples: [MotionSample]; let file_base64: String; let crc32: UInt32; let chunk_index: Int; let gaps: [MotionGap] }
        let fixture = try load(Fixture.self, "motion.json")
        let file = try XCTUnwrap(Data(base64Encoded: fixture.file_base64))
        XCTAssertEqual(try MotionFile.decode(file), fixture.samples)
        XCTAssertEqual(MotionFile.encode(fixture.samples, chunkIndex: fixture.chunk_index), file)
        XCTAssertEqual(try MotionFile.info(file).crc32, fixture.crc32)

        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: folder) }
        let writer = try MotionChunkWriter(directory: folder, sessionID: "s", sampleRate: 100)
        try writer.append(fixture.samples)
        let gaps = try writer.finish().gaps
        XCTAssertEqual(gaps.map(\.afterSeq), fixture.gaps.map(\.afterSeq))
        assertClose([gaps.map(\.seconds)], [fixture.gaps.map(\.seconds)], "gaps")
    }

    /// Both sides keep the same samples of a recording that was cut off, and the Watch knows when it ended before it touches the files.
    func testRecovery() throws {
        struct Expected: Decodable { let sample_count: Int; let first_t, last_t: Double; let gaps: [MotionGap]; let chunks: [[UInt32]] }
        struct Case: Decodable { let name: String; let files: [String]; let expected: Expected }
        struct Fixture: Decodable { let cases: [Case] }
        for item in try load(Fixture.self, "recovery.json").cases {
            let session = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
            let folder = session.appendingPathComponent("motion")
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            defer { try? FileManager.default.removeItem(at: session) }
            let files = try item.files.map { try XCTUnwrap(Data(base64Encoded: $0)) }
            for (index, data) in files.enumerated() { try data.write(to: folder.appendingPathComponent(MotionFile.fileName(index))) }

            XCTAssertEqual(MotionChunkWriter.lastTime(directory: session), item.expected.last_t, item.name)
            let manifest = try MotionChunkWriter.recover(directory: session, sessionID: "s", sampleRate: 100)
            XCTAssertEqual(manifest.sampleCount, item.expected.sample_count, item.name)
            XCTAssertEqual([manifest.firstT, manifest.lastT], [item.expected.first_t, item.expected.last_t], item.name)
            XCTAssertEqual(manifest.gaps, item.expected.gaps, item.name)
            XCTAssertEqual(manifest.chunks.map { [UInt32($0.count), $0.crc32] }, item.expected.chunks, item.name)

            // Nothing that was read is thrown away for good.
            let whole = try MotionFile.decode(XCTUnwrap(files.last)).count + (files.count > 1 ? MotionFile.decode(files[0]).count : 0)
            let aside = folder.appendingPathComponent(MotionFile.fileName(files.count - 1) + ".corrupt")
            XCTAssertEqual(try? Data(contentsOf: aside), whole > item.expected.sample_count ? files.last : nil, item.name)
        }
    }

    func testPeaks() throws {
        struct Fixture: Decodable { struct Case: Decodable { let name: String; let t, dps: [Double]; let expected: [Int] }; let cases: [Case] }
        let cases = try load(Fixture.self, "peaks.json").cases
        XCTAssertFalse(cases.isEmpty)
        for item in cases { XCTAssertEqual(StrokeDetector.peaks(t: item.t, dps: item.dps), item.expected, item.name) }
        for item in cases {
            var live = LivePeaks(minHeight: TennisConfig.strokeThresholdDPS, minSeparation: TennisConfig.strokeMinDistance)
            for (t, dps) in zip(item.t, item.dps) { live.add(t: t, value: dps) }
            XCTAssertEqual(live.times, item.expected.map { item.t[$0] }, "live, " + item.name)
        }
    }

    func testWindow() throws {
        struct Fixture: Decodable { let samples: [MotionSample]; let center: Double; let expected, expected_left: [Float] }
        let fixture = try load(Fixture.self, "window.json")
        for (hand, expected) in [(Hand.right, fixture.expected), (.left, fixture.expected_left)] {
            let window = try XCTUnwrap(MotionWindow.make(samples: fixture.samples, center: fixture.center, racketHand: hand))
            XCTAssertEqual(window.count, 540)
            XCTAssertEqual(expected.count, 540)
            for (index, pair) in zip(window, expected).enumerated() {
                XCTAssertEqual(pair.0, pair.1, accuracy: 1e-4, "\(hand) value \(index)")
            }
        }
    }

    func testMirroredWindow() throws {
        struct Fixture: Decodable { let expected, expected_left: [Float] }
        let fixture = try load(Fixture.self, "window.json")
        for (mine, theirs) in zip(MotionWindow.mirrored(fixture.expected), fixture.expected_left) { XCTAssertEqual(mine, theirs, accuracy: 1e-4) }
    }

    func testHands() throws {
        struct Case: Decodable { let name: String; let declared, mirrored: [[Double]]; let worn: Bool; let expected: HandVerdict }
        struct Fixture: Decodable { let cases: [Case] }
        let cases = try load(Fixture.self, "hands.json").cases
        XCTAssertEqual(Set(cases.map(\.expected)), Set(HandVerdict.allCases))
        for item in cases {
            XCTAssertEqual(HandVerdict(declared: item.declared, mirrored: item.mirrored, wornOnRacketHand: item.worn), item.expected, item.name)
        }
    }

    func testScan() throws {
        struct Stroke: Decodable { let t: Double; let kind: StrokeKind; let confidence: Double }
        struct Fixture: Decodable { let first, last: Double; let times: [Double]; let probabilities: [[Double]?]; let expected: [Stroke] }
        let fixture = try load(Fixture.self, "scan.json")
        let times = StrokeScanner.times(first: fixture.first, last: fixture.last)
        XCTAssertEqual(times.count, fixture.times.count)
        for (mine, theirs) in zip(times, fixture.times) { XCTAssertEqual(mine, theirs, accuracy: 1e-9) }
        let found = StrokeScanner.pick(times: times, probabilities: fixture.probabilities)
        XCTAssertEqual(found.map(\.kind), fixture.expected.map(\.kind))
        for (mine, theirs) in zip(found, fixture.expected) {
            XCTAssertEqual(mine.t, theirs.t, accuracy: 1e-9)
            XCTAssertEqual(mine.confidence, theirs.confidence, accuracy: 1e-9)
        }
        XCTAssertTrue(StrokeScanner.times(first: 0, last: 1.4).isEmpty)
        XCTAssertTrue(StrokeScanner.pick(times: [], probabilities: []).isEmpty)
    }

    func testClaps() throws {
        struct Sample: Decodable { let t: Double; let acc: Vec3 }
        struct Watch: Decodable { let samples: [Sample]; let expected: [[Double]] }
        struct Audio: Decodable { let sample_rate, start_time: Double; let samples: [Float]; let onsets: [Double]; let expected: [[Double]] }
        struct Fixture: Decodable { let watch: Watch; let audio: Audio }
        let fixture = try load(Fixture.self, "claps.json")
        let samples = fixture.watch.samples.enumerated().map {
            MotionSample(t: $1.t, seq: UInt32($0), acc: $1.acc, gyro: .zero, gravity: .zero, quat: .zero)
        }
        assertClose(ClapFinder.watch(samples: samples), fixture.watch.expected, "watch")
        var listener = ClapListener()
        let heard = samples.first { sample in
            listener.add([sample])
            return listener.rhythm.isComplete
        }
        let end = try XCTUnwrap(fixture.watch.expected.first?.last)
        XCTAssertEqual(try XCTUnwrap(heard).t, end + TennisConfig.clapMinDistance, accuracy: 0.011, "the first group, as soon as it is sure")
        assertClose(ClapFinder.audio(samples: fixture.audio.samples, sampleRate: fixture.audio.sample_rate,
                                     startTime: fixture.audio.start_time), fixture.audio.expected, "audio")
        XCTAssertFalse(fixture.audio.onsets.isEmpty)
        assertClose([ClapFinder.onsets(samples: fixture.audio.samples, sampleRate: fixture.audio.sample_rate,
                                       startTime: fixture.audio.start_time)], [fixture.audio.onsets], "onsets")
    }

    func testSync() throws {
        struct Expected: Decodable { let a, b: Double; let status: SyncStatus; let holdout_error_s: Double? }
        struct Case: Decodable { let name: String; let watch, video: [[Double]]; let expected: Expected }
        struct Match: Decodable { let offset: Double; let matches, runner_up: Int }
        struct Strokes: Decodable { let watch, video: [Double]; let max_shift: Double; let expected: Match }
        struct Clock: Decodable { let a, b: Double; let status: SyncStatus; let stroke_offset_s: Double?; let anchors: Int }
        struct Everything: Decodable {
            let name: String; let watch_claps, video_claps: [[Double]]; let watch_strokes, video_hits: [Double]
            let expected_offset: Double; let knows_real_time: Bool; let expected: Clock
        }
        struct Fixture: Decodable { let cases: [Case]; let strokes: Strokes; let resolve: [Everything] }
        let fixture = try load(Fixture.self, "sync.json")
        XCTAssertFalse(fixture.cases.isEmpty)
        for item in fixture.cases {
            let record = ClockSync.fit(watch: item.watch, video: item.video)
            XCTAssertEqual(record.status, item.expected.status, item.name)
            assertClose(record.a, item.expected.a, 1e-6, item.name + " a")
            assertClose(record.b, item.expected.b, 1e-6, item.name + " b")
            assertClose(record.holdoutErrorS, item.expected.holdout_error_s, 1e-6, item.name + " holdout")
        }
        let match = try XCTUnwrap(ClockSync.alignStrokes(watch: fixture.strokes.watch, video: fixture.strokes.video,
                                                         maxShift: fixture.strokes.max_shift))
        XCTAssertEqual(match.matches, fixture.strokes.expected.matches)
        XCTAssertEqual(match.runnerUp, fixture.strokes.expected.runner_up)
        assertClose(match.offset, fixture.strokes.expected.offset, 1e-6, "offset")
        XCTAssertFalse(fixture.resolve.isEmpty)
        for item in fixture.resolve {
            let record = ClockSync.resolve(watchClaps: item.watch_claps, videoClaps: item.video_claps, watchStrokes: item.watch_strokes,
                                           videoHits: item.video_hits, expected: item.expected_offset, knowsRealTime: item.knows_real_time)
            XCTAssertEqual(record.status, item.expected.status, item.name)
            XCTAssertEqual(record.anchors.count, item.expected.anchors, item.name)
            assertClose(record.a, item.expected.a, 1e-6, item.name + " a")
            assertClose(record.b, item.expected.b, 1e-6, item.name + " b")
            assertClose(record.strokeOffsetS, item.expected.stroke_offset_s, 1e-6, item.name + " stroke offset")
        }
    }

    func testHomography() throws {
        struct Probe: Decodable { let image, court: Point2 }
        struct Case: Decodable { let image, court: [Point2]; let expected_m: [Double]; let probes: [Probe] }
        struct Landmark: Decodable { let name: String; let x, y: Double }
        struct Extra: Decodable { let extra_cases: [Case]; let landmarks: [Landmark] }
        let extra = try load(Extra.self, "homography.json")
        for (index, item) in ([try load(Case.self, "homography.json")] + extra.extra_cases).enumerated() {
            let map = try XCTUnwrap(Homography.fit(image: item.image, court: item.court))
            assertClose([map.m], [item.expected_m], "matrix \(index)")
            XCTAssertFalse(item.probes.isEmpty)
            for probe in item.probes {
                assertClose(map.toCourt(probe.image), probe.court, "probe \(index)")
                XCTAssertLessThan(map.toImage(probe.court).distance(to: probe.image), 1e-6)
            }
        }
        XCTAssertEqual(Set(Court.points.map(\.name)), Set(extra.landmarks.map(\.name)))
        XCTAssertEqual(Court.points.count, extra.landmarks.count)
        for landmark in extra.landmarks {
            assertClose(try XCTUnwrap(Court.position(named: landmark.name)), Point2(x: landmark.x, y: landmark.y), landmark.name)
        }
    }

    func testTrack() throws {
        struct Speed: Decodable { let at: Double; let expected: Double? }
        struct Fixture: Decodable { let t: [Double]; let points, smoothed: [Point2]; let speeds: [Speed] }
        let fixture = try load(Fixture.self, "track.json")
        let smoothed = TrackSmoother.smooth(t: fixture.t, points: fixture.points)
        XCTAssertEqual(smoothed.count, fixture.smoothed.count)
        for (index, pair) in zip(smoothed, fixture.smoothed).enumerated() { assertClose(pair.0, pair.1, "point \(index)") }
        XCTAssertFalse(fixture.speeds.isEmpty)
        for speed in fixture.speeds {
            assertClose(TrackSmoother.runSpeed(at: speed.at, t: fixture.t, points: smoothed), speed.expected, 1e-6,
                        "speed at \(speed.at)")
        }
    }

    func testMiss() throws {
        struct Expected: Decodable {
            let verdict: MissVerdict; let n, available, without_position, unfinished: Int; let next_look: Int?
            let coefficient, ci_low, ci_high, running_rate, standing_rate, saved: Double?
        }
        struct Fatigue: Decodable { let verdict: MissVerdict; let n, sessions: Int; let coefficient, ci_low, ci_high: Double? }
        struct Case: Decodable { let name: String; let rows: [ShotRow]; let expected: Expected; let fatigue: Fatigue }
        struct Fixture: Decodable { let cases: [Case] }
        let cases = try load(Fixture.self, "miss.json").cases
        XCTAssertFalse(cases.isEmpty)
        for item in cases {
            let report = MissAnalysis.run(item.rows)
            XCTAssertEqual(report.verdict, item.expected.verdict, item.name)
            XCTAssertEqual(report.n, item.expected.n, item.name)
            XCTAssertEqual(report.available, item.expected.available, item.name)
            XCTAssertEqual(report.unfinished, item.expected.unfinished, item.name)
            XCTAssertEqual(report.nextLook, item.expected.next_look, item.name)
            XCTAssertEqual(report.withoutPosition, item.expected.without_position, item.name)
            assertClose(report.coefficient, item.expected.coefficient, 1e-5, item.name + " coefficient")
            assertClose(report.ciLow, item.expected.ci_low, 1e-5, item.name + " ci_low")
            assertClose(report.ciHigh, item.expected.ci_high, 1e-5, item.name + " ci_high")
            assertClose(report.runningRate, item.expected.running_rate, 1e-5, item.name + " running_rate")
            assertClose(report.standingRate, item.expected.standing_rate, 1e-5, item.name + " standing_rate")
            let fatigue = MissAnalysis.fatigue(item.rows)
            XCTAssertEqual(fatigue.verdict, item.fatigue.verdict, item.name + " fatigue")
            XCTAssertEqual(fatigue.n, item.fatigue.n, item.name + " fatigue n")
            XCTAssertEqual(fatigue.sessions, item.fatigue.sessions, item.name + " fatigue sessions")
            assertClose(fatigue.coefficient, item.fatigue.coefficient, 1e-5, item.name + " fatigue coefficient")
            assertClose(fatigue.ciLow, item.fatigue.ci_low, 1e-5, item.name + " fatigue ci_low")
            assertClose(fatigue.ciHigh, item.fatigue.ci_high, 1e-5, item.name + " fatigue ci_high")
            // A share of 1e-5 times several hundred strokes.
            assertClose(report.saved, item.expected.saved, 1e-5 * Double(max(1, report.runningCount)), item.name + " saved")
        }
    }

    func testUnusual() throws {
        struct Case: Decodable { let name: String; let value, noise: Double; let history: [Double]; let expected: UnusualVerdict }
        struct Rate: Decodable { let history: [Double]; let n, n_history: Int; let expected: Double }
        struct Swing: Decodable { let q25, q75: Double; let n, n_history: Int; let expected: Double }
        struct Earlier: Decodable { let value: Double; let n: Int }
        struct Share: Decodable { let name: String; let value: Double; let n: Int; let earlier: [Earlier]; let low, high: Double; let expected: UnusualVerdict }
        struct Fixture: Decodable { let cases: [Case]; let rates: [Share]; let rate_noise: [Rate]; let swing_noise: [Swing] }
        let fixture = try load(Fixture.self, "unusual.json")
        XCTAssertFalse(fixture.cases.isEmpty)
        for item in fixture.cases {
            XCTAssertEqual(SessionSummary.unusual(value: item.value, noise: item.noise, history: item.history), item.expected, item.name)
        }
        XCTAssertFalse(fixture.rates.isEmpty)
        for item in fixture.rates {
            let earlier = item.earlier.map { (value: $0.value, n: $0.n) }
            XCTAssertEqual(SessionSummary.unusualRate((item.value, item.n), earlier: earlier), item.expected, item.name)
            let range = try XCTUnwrap(SessionSummary.usualRateRange(n: item.n, earlier: earlier))
            assertClose(range.low, item.low, 1e-6, item.name)
            assertClose(range.high, item.high, 1e-6, item.name)
        }
        for item in fixture.rate_noise {
            assertClose(SessionSummary.rateNoise(history: item.history, n: item.n, earlier: item.n_history), item.expected, 1e-6, "rate noise")
        }
        for item in fixture.swing_noise {
            let spread = SwingSpread(n: item.n, median: 0, q1: item.q25, q3: item.q75)
            assertClose(SessionSummary.swingNoise(spread, earlier: item.n_history), item.expected, 1e-6, "swing noise")
        }
    }

    func testTrial() throws {
        struct Expected: Decodable { let verdict: TrialVerdict; let diff, p: Double? }
        struct Case: Decodable { let name: String; let blocks: [TrialBlock]; let seed: UInt64; let expected: Expected }
        struct Plan: Decodable { let blocks_per_arm: Int; let seed: UInt64; let expected: [String] }
        struct Fixture: Decodable { let cases: [Case]; let plans: [Plan] }
        let fixture = try load(Fixture.self, "trial.json")
        XCTAssertFalse(fixture.cases.isEmpty)
        for item in fixture.cases {
            let report = TrialAnalysis.run(item.blocks, seed: item.seed)
            XCTAssertEqual(report.verdict, item.expected.verdict, item.name)
            assertClose(report.diff, item.expected.diff, 1e-6, item.name + " diff")
            assertClose(report.p, item.expected.p, 1e-6, item.name + " p")
        }
        for plan in fixture.plans {
            XCTAssertEqual(TrialPlan.make(blocksPerArm: plan.blocks_per_arm, seed: plan.seed), plan.expected)
        }
    }

    func testPlays() throws {
        struct Look: Decodable { let t: Double; let sees: Bool }
        struct Case: Decodable { let name: String; let hits, strokes: [Double]; let looks: [Look]; let from, to: Double; let expected: [PlayRecord] }
        struct Probe: Decodable { let t: Double; let expected: Int? }
        struct Heart: Decodable { let readings: [HeartReading]; let probes: [Probe] }
        struct Usual: Decodable { let curves: [[Int?]]; let low, high: [Double?] }
        struct Fixture: Decodable { let plays: [Case]; let heart: Heart; let usual: Usual }
        let fixture = try load(Fixture.self, "plays.json")
        XCTAssertFalse(fixture.plays.isEmpty)
        for item in fixture.plays {
            let plays = PlayFinder.plays(hits: item.hits, strokes: item.strokes, looks: item.looks.map { ($0.t, $0.sees) }, from: item.from, to: item.to)
            XCTAssertEqual(plays.map(\.hits), item.expected.map(\.hits), item.name)
            XCTAssertEqual(plays.map(\.strokes), item.expected.map(\.strokes), item.name)
            XCTAssertEqual(plays.map(\.sure), item.expected.map(\.sure), item.name)
            assertClose(plays.map { [$0.startT, $0.endT] }, item.expected.map { [$0.startT, $0.endT] }, item.name)
        }
        for probe in fixture.heart.probes { XCTAssertEqual(HeartRate.at(probe.t, in: fixture.heart.readings), probe.expected, "at \(probe.t)") }
        let usual = try XCTUnwrap(SwingCurve.usual(fixture.usual.curves))
        for (mine, theirs) in [(usual.low, fixture.usual.low), (usual.high, fixture.usual.high)] {
            XCTAssertEqual(mine.count, theirs.count)
            for (a, b) in zip(mine, theirs) { assertClose(a, b, 1e-6, "usual") }
        }
        XCTAssertNil(SwingCurve.usual(Array(fixture.usual.curves.prefix(29))))
    }

    func testWrist() throws {
        struct Samples: Decodable { let t: [Double]; let acc, gyro, gravity: [Vec3] }
        struct Expected: Decodable { let snap_s: Double?; let wrist: String?; let height_deg, roll_deg: Int?; let face, top: [Double]? }
        struct Case: Decodable { let name: String; let samples: Samples; let center: Double; let side: Int; let hand: Hand; let expected: Expected }
        struct Side: Decodable { let force_x: [Float]; let expected: Int }
        struct Pack: Decodable { let points: [[Double]]; let pull: [Double]; let expected: String }
        struct Fixture: Decodable { let cases: [Case]; let sides: [Side]; let pack: Pack }
        let fixture = try load(Fixture.self, "wrist.json")
        XCTAssertFalse(fixture.cases.isEmpty)
        func same(_ mine: Int?, _ theirs: Int?, _ name: String) { assertClose(mine.map(Double.init), theirs.map(Double.init), 1, name) }
        for item in fixture.cases {
            let samples = item.samples.t.indices.map { i in
                MotionSample(t: item.samples.t[i], seq: UInt32(i), acc: item.samples.acc[i], gyro: item.samples.gyro[i], gravity: item.samples.gravity[i], quat: .zero)
            }
            let made = WristRecord(samples, around: item.center, side: item.side, hand: item.hand)
            assertClose(made.snapS, item.expected.snap_s, 0.001, item.name + " snap")
            same(made.heightDeg, item.expected.height_deg, item.name + " height")
            same(made.rollDeg, item.expected.roll_deg, item.name + " roll")
            for (mine, theirs) in [(made.face, item.expected.face), (made.top, item.expected.top)] {
                XCTAssertEqual(mine?.count, theirs?.count, item.name)
                for (a, b) in zip(mine ?? [], theirs ?? []) { assertClose(a, b, 0.02, item.name + " Watch") }
            }
            guard let text = made.wrist, let expected = item.expected.wrist else { XCTAssertEqual(made.wrist, item.expected.wrist, item.name); continue }
            XCTAssertEqual(text.count, expected.count)
            let (mine, theirs) = (try XCTUnwrap(WristPath(packed: text)), try XCTUnwrap(WristPath(packed: expected)))
            for index in 0..<WristPath.count {
                let away = mine.points[index] - theirs.points[index]
                XCTAssertLessThanOrEqual((away * away).sum().squareRoot(), 0.008, "\(item.name), point \(index)")
                XCTAssertEqual(mine.pull[index], theirs.pull[index], accuracy: TennisConfig.webWristUnitG + 1e-9, "\(item.name), pull \(index)")
            }
        }
        for item in fixture.sides {
            let samples = item.force_x.map { MotionSample(t: 0, seq: 0, acc: .zero, gyro: .zero, gravity: Vec3(x: -$0, y: 0, z: 0), quat: .zero) }
            XCTAssertEqual(WristPath.side(samples), item.expected, "\(item.force_x)")
        }
        XCTAssertEqual(WristPath(points: fixture.pack.points.map { SIMD3($0) }, pull: fixture.pack.pull).packed, fixture.pack.expected)
        XCTAssertNil(WristPath(packed: fixture.pack.expected), "a path of another length")
    }

    func testGroups() throws {
        struct Expected: Decodable { let state: StrokeGroups.State; let letters: [String?] }
        struct Case: Decodable { let name: String; let wrists: [String]; let ends: [Int]; let expected: Expected }
        struct Fixture: Decodable { let cases: [Case] }
        let cases = try load(Fixture.self, "groups.json").cases
        XCTAssertEqual(Set(cases.map(\.expected.state)), [.split, .one, .few])
        for item in cases {
            let groups = try XCTUnwrap(StrokeGroups(wrists: item.wrists, ends: item.ends))
            XCTAssertEqual(groups.state, item.expected.state, item.name)
            XCTAssertEqual(groups.letters, item.expected.letters, item.name)
        }
        XCTAssertNil(StrokeGroups(wrists: [], ends: []))
        XCTAssertNil(StrokeGroups(wrists: ["AAAA"], ends: [1]))
    }

    func testAdvice() throws {
        struct Session: Decodable {
            let id: [String]; let t: [Double]; let kind: [StrokeKind]; let way: [String?]; let depth_m, run_mps: [Double?]; let outcome: [ShotOutcome?]; let marked, can_watch: [Bool]; let filmed: [Bool]?; let hand: Hand?

            var strokes: [AdviceStroke] {
                id.indices.map { AdviceStroke(id: id[$0], t: t[$0], kind: kind[$0], outcome: outcome[$0], depthM: depth_m[$0], runMPS: run_mps[$0],
                                              way: way[$0].map { $0 == "odd" ? .odd : .group($0) }, isMarked: marked[$0], canWatch: can_watch[$0], filmed: filmed?[$0], hand: hand ?? .right) }
            }
        }
        struct Top: Decodable { let scope: String; let hand: Hand; let kind: StrokeKind; let zone, way: String?; let n, k: Int; let score: Double }
        struct Lost: Decodable {
            let grade: LostReport.Grade; let why: LostReport.Missing?; let need, n, k, tests, sessions, same: Int; let top: Top?; let d, lo, hi: Double?; let p: Double
        }
        struct Next: Decodable, Equatable { let `do`: String; let need: Int; let `try`, hand, kind, zone, way: String? }
        struct Rate: Decodable { let kind: StrokeKind; let n, known, `in`: Int; let rate: Double? }
        struct Expected: Decodable { let lost: Lost; let next: Next; let review: [[String]]; let rates: [Rate] }
        struct Case: Decodable { let name: String; let sessions: [Session]; let expected: Expected }
        struct Zone: Decodable { let depth_m: Double?; let expected: StandingZone? }
        struct Fixture: Decodable { let cases: [Case]; let zones: [Zone] }

        func names(_ cell: LostReport.Cell?) -> [String?] {
            switch cell?.scope {
            case nil: return [nil, nil, nil, nil]
            case .kind: return ["kind", cell?.kind.rawValue, nil, nil]
            case .zone(let zone): return ["zone", cell?.kind.rawValue, zone.rawValue, nil]
            case .way(let way): return ["way", cell?.kind.rawValue, nil, way]
            }
        }
        func next(_ report: LostReport) -> Next {
            switch Advice.next(report) {
            case .keep: return Next(do: "keep", need: report.needed, try: nil, hand: nil, kind: nil, zone: nil, way: nil)
            case .record: return Next(do: "record", need: report.needed, try: nil, hand: nil, kind: nil, zone: nil, way: nil)
            case .attempt(let attempt, let cell):
                let names = names(cell)
                return Next(do: "cell", need: report.needed, try: attempt.rawValue, hand: cell.hand.rawValue, kind: names[1], zone: names[2], way: names[3])
            }
        }

        let fixture = try load(Fixture.self, "advice.json")
        XCTAssertEqual(fixture.cases.count, 21)
        for item in fixture.cases {
            let sessions = item.sessions.map(\.strokes), expected = item.expected
            let lost = Advice.lost(sessions), pooled = lost.top?.pooled
            XCTAssertEqual(lost.grade, expected.lost.grade, item.name)
            XCTAssertEqual(lost.missing, expected.lost.why, item.name)
            XCTAssertEqual([lost.needed, lost.strokes, lost.misses, lost.tests, pooled?.sessions ?? 0, pooled?.same ?? 0],
                           [expected.lost.need, expected.lost.n, expected.lost.k, expected.lost.tests, expected.lost.sessions, expected.lost.same], item.name)
            XCTAssertEqual(names(lost.top), [expected.lost.top?.scope, expected.lost.top?.kind.rawValue, expected.lost.top?.zone, expected.lost.top?.way], item.name)
            XCTAssertEqual(lost.top?.hand, expected.lost.top?.hand, item.name)
            XCTAssertEqual([lost.top?.strokes, lost.top?.misses], [expected.lost.top?.n, expected.lost.top?.k], item.name)
            assertClose(lost.top?.score, expected.lost.top?.score, 1e-6, item.name)
            assertClose(lost.top?.extra, expected.lost.d, 1e-6, item.name)
            assertClose(pooled?.low, expected.lost.lo, 1e-6, item.name)
            assertClose(pooled?.high, expected.lost.hi, 1e-6, item.name)
            assertClose(pooled?.p ?? 1, expected.lost.p, 1e-6, item.name)
            XCTAssertEqual(next(lost), expected.next, item.name)
            let last = try XCTUnwrap(sessions.last)
            XCTAssertEqual(Advice.review(last, lost).map { [$0.id, $0.reason.rawValue] }, expected.review, item.name)
            let rates = Advice.rates(last)
            XCTAssertEqual(rates.map(\.kind), expected.rates.map(\.kind), item.name)
            XCTAssertEqual(rates.map { [$0.strokes, $0.known, $0.landed] }, expected.rates.map { [$0.n, $0.known, $0.in] }, item.name)
            for (rate, wanted) in zip(rates, expected.rates) { assertClose(rate.share, wanted.rate, 1e-6, item.name) }
        }
        for zone in fixture.zones { XCTAssertEqual(Advice.zone(zone.depth_m), zone.expected, "\(zone.depth_m ?? .nan)") }
    }

    /// Every case after the first writes only the columns that differ from the session at the same place in the first.
    func testQuestions() throws {
        struct Columns: Decodable {
            let started_at_ms: Double?; let hand: Hand?; let drill: String?; let t: [Double]?; let kind: [StrokeKind]?; let outcome: [ShotOutcome?]?
            let filmed: [Bool?]?; let depth_m, run_mps, turn_dps: [Double?]?; let group: [String?]?
            /// An empty drill is written as `null`, which is not the same as not written.
            let writesDrill: Bool

            enum CodingKeys: CodingKey { case started_at_ms, hand, drill, t, kind, outcome, filmed, depth_m, run_mps, turn_dps, group }

            init(from decoder: Decoder) throws {
                let c = try decoder.container(keyedBy: CodingKeys.self)
                started_at_ms = try c.decodeIfPresent(Double.self, forKey: .started_at_ms); hand = try c.decodeIfPresent(Hand.self, forKey: .hand)
                drill = try c.decodeIfPresent(String.self, forKey: .drill); writesDrill = c.contains(.drill)
                t = try c.decodeIfPresent([Double].self, forKey: .t); kind = try c.decodeIfPresent([StrokeKind].self, forKey: .kind)
                outcome = try c.decodeIfPresent([ShotOutcome?].self, forKey: .outcome); filmed = try c.decodeIfPresent([Bool?].self, forKey: .filmed)
                depth_m = try c.decodeIfPresent([Double?].self, forKey: .depth_m); run_mps = try c.decodeIfPresent([Double?].self, forKey: .run_mps)
                turn_dps = try c.decodeIfPresent([Double?].self, forKey: .turn_dps); group = try c.decodeIfPresent([String?].self, forKey: .group)
            }

            func session(over first: Columns) -> SeasonSession {
                let t = t ?? first.t!, kind = kind ?? first.kind!, outcome = outcome ?? first.outcome!, filmed = filmed ?? first.filmed!, hand = hand ?? first.hand!
                let depth = depth_m ?? first.depth_m!, run = run_mps ?? first.run_mps!, turn = turn_dps ?? first.turn_dps!, group = group ?? first.group!
                return SeasonSession(startedAt: Date(timeIntervalSince1970: (started_at_ms ?? first.started_at_ms!) / 1000), drill: writesDrill ? drill : first.drill, strokes: t.indices.map { i in
                    SeasonStroke(AdviceStroke(id: "", t: t[i], kind: kind[i], outcome: outcome[i], depthM: depth[i], runMPS: run[i], filmed: filmed[i], hand: hand),
                                 group: group[i].map { $0 == "odd" ? .odd : $0 == "blind" ? .blind : .letter($0) }, turnDPS: turn[i])
                })
            }
        }
        struct State: Decodable { let hand: Hand; let kind: StrokeKind; let state: StrokeGroups.State; let usual: String }
        struct Look: Decodable, Equatable { let at, have, next: Int; let until: Double? }
        struct Count: Decodable, Equatable { let n, k: Int }
        struct Numbers: Decodable { let grade: LostReport.Grade?; let d, lo, hi: Double?; let p: Double; let n, sessions, same: Int? }
        struct Parts: Decodable { let style, same: Numbers }
        struct Kind: Decodable { let hand: Hand; let kind: StrokeKind; let stand, run: Count; let other: [Double?] }
        struct Chase: Decodable {
            let grade: LostReport.Grade; let why: QuestionGap?; let need: Int; let look: Look; let mixed: MixedWays?; let parts: Parts?; let shift: Numbers?; let stand, run: Count?
            let kinds: [Kind]?; let d, lo, hi: Double?; let p: Double; let n, sessions, same: Int
        }
        struct Measure: Decodable { let id: TiredReport.Sign; let n: Int; let d, lo, hi: Double?; let p: Double }
        struct Bin: Decodable { let from, n: Int; let miss: Count; let change: [String: Numbers?] }
        struct Tired: Decodable {
            let grade: LostReport.Grade; let why: QuestionGap?; let need: Int; let look: Look?; let mixed: MixedWays?; let drill: String?; let measure: TiredReport.Sign?; let worse: Bool?
            let from: Int?; let tests: Int; let measures: [Measure]?; let bins: [Bin]?; let d, lo, hi: Double?; let p: Double; let n, sessions, same: Int
        }
        struct Zone: Decodable { let zone: StandingZone; let n, k: Int; let rate: Double? }
        struct Places: Decodable { let hand: Hand; let kind: StrokeKind; let why: MissPlaces.Missing?; let zones: [Zone] }
        struct Expected: Decodable { let chase: Chase; let tired: Tired; let places: [Places] }
        struct Case: Decodable { let name: String; let states: [State]; let sessions: [Columns]; let expected: Expected }
        struct Fixture: Decodable { let cases: [Case] }

        func check(_ found: PooledSlope?, d: Double?, lo: Double?, hi: Double?, p: Double?, _ name: String) {
            assertClose(found?.d, d, 1e-6, "\(name), d")
            assertClose(found?.range?.lowerBound, lo, 1e-6, "\(name), low")
            assertClose(found?.range?.upperBound, hi, 1e-6, "\(name), high")
            assertClose(found?.p, p, 1e-6, "\(name), p")
        }
        func check(_ found: PooledSlope?, _ expected: Numbers?, _ name: String) {
            check(found, d: expected?.d, lo: expected?.lo, hi: expected?.hi, p: expected?.p, name)
            if let grade = expected?.grade { XCTAssertEqual(found?.grade, grade, name) }
            if let n = expected?.n { XCTAssertEqual([found?.strokes, found?.sessions, found?.same], [n, expected?.sessions, expected?.same], name) }
        }
        func look(_ look: SeasonLook?, _ until: Date?) -> Look? { look.map { Look(at: $0.at, have: $0.have, next: $0.next, until: until.map { ($0.timeIntervalSince1970 * 1000).rounded() }) } }
        func count(_ count: MissCount) -> Count { Count(n: count.strokes, k: count.misses) }

        let fixture = try load(Fixture.self, "questions.json")
        XCTAssertEqual(fixture.cases.count, 24)
        for item in fixture.cases {
            let sessions = zip(item.sessions, fixture.cases[0].sessions).map { $0.session(over: $1) }, name = item.name
            let ways = Dictionary(uniqueKeysWithValues: item.states.map { (HandKind(hand: $0.hand, kind: $0.kind), KindWays(state: $0.state, usual: $0.usual)) })
            let questions = SeasonQuestions(sessions, ways: ways)

            let chase = questions.chase(), wanted = item.expected.chase
            XCTAssertEqual(chase.grade, wanted.grade, name)
            XCTAssertEqual(chase.missing, wanted.why, name)
            XCTAssertEqual(chase.needed, wanted.need, name)
            XCTAssertEqual(chase.mixed, wanted.mixed, name)
            XCTAssertEqual(look(chase.look, chase.until), wanted.look, name)
            check(chase.difference, d: wanted.d, lo: wanted.lo, hi: wanted.hi, p: wanted.p, "\(name), chase")
            XCTAssertEqual([chase.difference.strokes, chase.difference.sessions, chase.difference.same], [wanted.n, wanted.sessions, wanted.same], name)
            check(chase.byWay, wanted.parts?.style, "\(name), style")
            check(chase.sameWay, wanted.parts?.same, "\(name), same")
            check(chase.shift, wanted.shift, "\(name), shift")
            XCTAssertEqual(count(chase.standing), wanted.stand ?? Count(n: 0, k: 0), name)
            XCTAssertEqual(count(chase.running), wanted.run ?? Count(n: 0, k: 0), name)
            XCTAssertEqual(chase.kinds.map(\.own), (wanted.kinds ?? []).map { HandKind(hand: $0.hand, kind: $0.kind) }, name)
            for (kind, expected) in zip(chase.kinds, wanted.kinds ?? []) {
                XCTAssertEqual([count(kind.standing), count(kind.running)], [expected.stand, expected.run], name)
                assertClose(kind.otherStanding, expected.other[0], 1e-6, name)
                assertClose(kind.otherRunning, expected.other[1], 1e-6, name)
            }

            let tired = questions.tired(), late = item.expected.tired
            XCTAssertEqual(tired.grade, late.grade, name)
            XCTAssertEqual(tired.missing, late.why, name)
            XCTAssertEqual(tired.needed, late.need, name)
            XCTAssertEqual(tired.mixed, late.mixed, name)
            XCTAssertEqual(look(tired.look, tired.until), late.look, name)
            XCTAssertEqual(tired.drill, late.drill, name)
            XCTAssertEqual(tired.sign, late.measure, name)
            XCTAssertEqual(tired.from, late.from, name)
            XCTAssertEqual(tired.measures.map(\.sign), (late.measures ?? []).map(\.id), name)
            XCTAssertEqual(tired.measures.map(\.strokes), (late.measures ?? []).map(\.n), name)
            for (measure, expected) in zip(tired.measures, late.measures ?? []) {
                check(measure.change, d: expected.d, lo: expected.lo, hi: expected.hi, p: expected.p, "\(name), \(expected.id)")
            }
            if let worse = late.worse {
                XCTAssertEqual(tired.isWorse, worse, name)
                XCTAssertEqual([tired.change.strokes, tired.change.sessions, tired.change.same], [late.n, late.sessions, late.same], name)
            }
            XCTAssertEqual(tired.bins.map(\.minute), (late.bins ?? []).map(\.from), name)
            for (bin, expected) in zip(tired.bins, late.bins ?? []) {
                XCTAssertEqual([bin.strokes, bin.misses.strokes, bin.misses.misses], [expected.n, expected.miss.n, expected.miss.k], name)
                for sign in TiredReport.Sign.allCases { check(bin.change[sign], expected.change[sign.rawValue] ?? nil, "\(name), \(sign) from \(bin.minute)") }
            }

            let places = Advice.places(sessions.map { $0.strokes.map(\.stroke) })
            XCTAssertEqual(places.map(\.own), item.expected.places.map { HandKind(hand: $0.hand, kind: $0.kind) }, name)
            XCTAssertEqual(places.map { $0.zones.map { [$0.count.strokes, $0.count.misses] } }, item.expected.places.map { $0.zones.map { [$0.n, $0.k] } }, name)
            XCTAssertEqual(places.map(\.missing), item.expected.places.map(\.why), name)
            for (zone, expected) in zip(places.flatMap(\.zones), item.expected.places.flatMap(\.zones)) { assertClose(zone.rate, expected.rate, 1e-9, name) }
        }
    }

    func testHealth() throws {
        struct Heart: Decodable { let t: [Double]; let bpm: [Int] }
        struct Session: Decodable {
            let duration_s, gap_s, film_s, film_paused_s: Double?; let energy_kcal, distance_watch_m: Int?; let heart: Heart?; let track: WebTrack?
        }
        struct Numbers: Decodable {
            let played_s: Double?; let energy_kcal: Int?; let bpm_mean: Double?; let bpm_max: Int?; let zones_s: [Double]?
            let watch_m: Int?; let video_m, video_seen_s: Double?; let n: [String: Int]?
        }
        struct Expected: Decodable { let sessions: [Numbers]; let total: Numbers }
        struct Case: Decodable { let name: String; let hr_max: Int?; let sessions: [Session]; let expected: Expected }
        struct Highest: Decodable { let own, birth_year: Int?; let year: Int; let expected: Int? }
        struct Fixture: Decodable { let cases: [Case]; let max: [Highest] }

        func check(_ found: SessionHealth, _ expected: Numbers, _ name: String) {
            assertClose(found.playedS, expected.played_s, 1e-6, "\(name), played")
            XCTAssertEqual(found.energyKcal, expected.energy_kcal, name)
            assertClose(found.bpmMean, expected.bpm_mean, 1e-6, "\(name), mean")
            XCTAssertEqual(found.bpmMax, expected.bpm_max, name)
            assertClose([found.zonesS ?? []], [expected.zones_s ?? []], "\(name), zones")
            XCTAssertEqual(found.zonesS == nil, expected.zones_s == nil, name)
            XCTAssertEqual(found.watchM, expected.watch_m, name)
            assertClose(found.videoM, expected.video_m, 1e-6, "\(name), film")
            assertClose(found.videoSeenS, expected.video_seen_s, 1e-6, "\(name), seen")
        }
        let fixture = try load(Fixture.self, "health.json")
        for item in fixture.cases {
            let sessions = item.sessions.map { one in
                SessionHealth(playedS: SessionHealth.played(durationS: one.duration_s, gapS: one.gap_s, filmS: one.film_s, filmPausedS: one.film_paused_s),
                              energyKcal: one.energy_kcal, heart: one.heart.map { zip($0.t, $0.bpm).map(HeartReading.init) } ?? [],
                              distanceWatchM: one.distance_watch_m, track: one.track, hrMax: item.hr_max)
            }
            XCTAssertEqual(sessions.count, item.expected.sessions.count, item.name)
            for (index, pair) in zip(sessions, item.expected.sessions).enumerated() { check(pair.0, pair.1, "\(item.name), session \(index)") }
            let total = SessionHealth.total(sessions)
            check(total.numbers, item.expected.total, "\(item.name), total")
            XCTAssertEqual(total.sessions, sessions.count)
            XCTAssertEqual(["played_s": total.played, "energy_kcal": total.energy, "bpm_mean": total.heart, "bpm_max": total.heart, "zones_s": total.zones,
                            "watch_m": total.watch, "video_m": total.video, "video_seen_s": total.video], item.expected.total.n, item.name)
        }
        for one in fixture.max {
            XCTAssertEqual(SessionHealth.hrMax(own: one.own, birthYear: one.birth_year, year: one.year), one.expected, "\(one.own ?? 0), \(one.birth_year ?? 0)")
        }
    }

    /// The phone counts from the files of a session, the web from the export of it.
    func testHealthOfAFolderIsTheHealthOfItsExport() throws {
        struct Session: Decodable {
            let session: SessionInfo; let manifest: MotionManifest?; let film: FilmRecord?; let sync: SyncRecord?; let positions: [PositionRecord]
        }
        struct Input: Decodable { let sessions: [Session] }
        struct Fixture: Decodable { let input: Input }
        for item in try load(Fixture.self, "web-export.json").input.sessions {
            let web = WebSession(info: item.session, manifest: item.manifest, found: [], events: [], labels: [], outcomes: [], positions: item.positions,
                                 sync: item.sync, blocks: [], samples: [], synthetic: true, film: item.film)
            let exported = SessionHealth(playedS: SessionHealth.played(durationS: web.durationS, gapS: web.gapS, filmS: web.filmS, filmPausedS: web.filmPausedS),
                                         energyKcal: web.energyKcal, heart: web.heart.map { zip($0.t, $0.bpm).map(HeartReading.init) } ?? [],
                                         distanceWatchM: web.distanceWatchM, track: web.track, hrMax: 190)
            XCTAssertEqual(SessionHealth(manifest: item.manifest, film: item.film, positions: item.positions, sync: item.sync, hrMax: 190), exported)
            XCTAssertNotNil(exported.playedS)
        }
    }

    func testWebExport() throws {
        struct Samples: Decodable { let t: [Double]; let gyro_x, gyro_y, gyro_z: [Float] }
        struct Session: Decodable {
            let session: SessionInfo; let manifest: MotionManifest?; let film: FilmRecord?; let sync: SyncRecord?; let strokes: StrokeFile?
            let plays: PlayFile?; let labels: [StrokeLabel]; let outcomes: [OutcomeRecord]; let positions: [PositionRecord]
            let blocks: [BlockRecord]; let samples: Samples?; let filmed: Set<String>
        }
        struct Input: Decodable { let web_player: String; let sessions: [Session] }
        struct Fixture: Decodable { let input: Input; let expected: JSONValue }
        let fixture = try load(Fixture.self, "web-export.json")
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: file) }
        let writer = try WebExportWriter(url: file, source: "python", date: XCTUnwrap(Timestamp.date("2026-01-03T08:00:00Z")))
        var history: [TrialSession] = []
        for item in fixture.input.sessions {
            let samples = item.samples.map { gyro in
                gyro.t.indices.map { i in
                    MotionSample(t: gyro.t[i], seq: UInt32(i), acc: .zero, gyro: Vec3(x: gyro.gyro_x[i], y: gyro.gyro_y[i], z: gyro.gyro_z[i]),
                                 gravity: .zero, quat: .zero)
                }
            } ?? []
            let strokes = item.strokes?.strokes ?? []
            let found = Set(strokes.map(\.eventID))
            let added = item.labels.filter { !found.contains($0.eventID) && !$0.deleted }
                .map { StrokeEvent.manual($0, samples: samples, sync: item.sync) }
            let events = strokes + added
            try writer.append(WebSession(info: item.session, player: fixture.input.web_player, manifest: item.manifest, found: strokes, events: events, labels: item.labels,
                                         outcomes: item.outcomes, positions: item.positions, sync: item.sync, blocks: item.blocks,
                                         samples: samples, synthetic: item.session.drill == "synthetic",
                                         film: item.film, plays: item.plays, filmed: item.filmed))
            let rows = ShotTable.build(session: item.session, strokes: events, labels: item.labels, outcomes: item.outcomes,
                                       positions: item.positions, startT: item.manifest?.firstT ?? 0, filmed: item.filmed)
            history.append(TrialSession(info: item.session, blocks: item.blocks, strokes: events, rows: rows))
        }
        // Which sessions an answer rests on is counted by the app, and tested there.
        let miss = WebMiss(MissAnalysis.run(history.flatMap(\.rows)), unverified: 1)
        let fatigue = WebFatigue(MissAnalysis.fatigue(sessions: history.map { (info: $0.info, rows: $0.rows) }), unverified: 1)
        let trials = TrialAnalysis.tallies(history).map { tally in
            WebTrial(trialID: tally.trialID, title: "Đánh cao qua lưới", blocksDone: tally.finished.count, blocksPlanned: tally.plannedBlocks,
                     report: tally.isComplete ? TrialAnalysis.run(tally, seed: 1) : nil)
        }
        try writer.finish(answers: WebAnswers(miss: miss, fatigue: fatigue, trials: trials))

        // `exported_at` and `source` belong to the writer; everything else must be the same.
        guard case .object(var made) = try TennisJSON.read(JSONValue.self, from: file),
              case .object(var expected) = fixture.expected else { return XCTFail("not an object") }
        for key in ["exported_at", "source"] {
            XCTAssertNotNil(made.removeValue(forKey: key), key)
            expected[key] = nil
        }
        compare(.object(made), .object(expected), "file", key: "")
        XCTAssertEqual(try TennisJSON.read(WebExport.self, from: file).sessions.count, fixture.input.sessions.count)
    }

    /// A new field is on the web only after every phone has sent its sessions again, and they do that when `webSchema` changes.
    /// So: change this list and `webSchema` (config.py, too) together.
    func testTheFieldsOfASessionBelongToTheirSchema() throws {
        struct Fixture: Decodable { let expected: JSONValue }
        guard case .object(let file) = try load(Fixture.self, "web-export.json").expected, case .list(let sessions)? = file["sessions"],
              case .object(let session)? = sessions.first, case .list(let strokes)? = session["strokes"], case .object(let stroke)? = strokes.first else {
            return XCTFail("not an export")
        }
        XCTAssertEqual(TennisConfig.webSchema, 6)
        XCTAssertEqual(session.keys.sorted(), [
            "blocks", "curve_from_s", "curve_step_s", "devices", "distance_watch_m", "drill", "duration_s", "energy_kcal", "film_paused_s", "film_s", "gap_s",
            "heart", "measures_swing", "phone_model", "player_id", "plays", "racket_hand", "rejected", "session_id", "started_at", "strokes", "sync_status", "synthetic", "track",
            "watch_model", "watch_wrist", "wrist_from_s", "wrist_step_s"
        ])
        XCTAssertEqual(stroke.keys.sorted(), [
            "bpm", "confidence", "corrected", "curve", "depth_m", "face", "filmed", "height_deg", "id", "kind", "marked", "model_kind", "outcome", "roll_deg", "run_mps",
            "snap_s", "swing_dps", "t", "top", "wrist", "x", "y"
        ])
    }

    func testWebExportWithoutAnswers() throws {
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: file) }
        let info = SessionInfo(sessionID: "s", playerID: "somebody", racketHand: .right, watchWrist: .right)
        // Added by hand where the Watch recorded nothing.
        let label = StrokeLabel(eventID: "mine", tWatch: 50, kind: .forehand, author: "player")
        let sample = MotionSample(t: 40, seq: 0, acc: .zero, gyro: Vec3(x: 1, y: 0, z: 0), gravity: .zero, quat: .zero)
        let session = WebSession(info: info, manifest: nil, found: [], events: [StrokeEvent.manual(label, samples: [sample], sync: nil)], labels: [label],
                                 outcomes: [], positions: [], sync: nil, blocks: [], samples: [sample], synthetic: false)
        XCTAssertEqual(session.strokes.map(\.t), [10])
        XCTAssertNil(session.strokes[0].swingDPS, "0 would be a made-up measurement")
        XCTAssertNil(session.strokes[0].confidence)
        XCTAssertEqual(session.strokes[0].curve, [Int?](repeating: nil, count: 101))
        XCTAssertNil(session.track)

        let writer = try WebExportWriter(url: file, source: "iphone")
        try writer.append(session)
        try writer.append(session)
        try writer.finish(answers: nil)
        XCTAssertFalse(try String(contentsOf: file, encoding: .utf8).contains("somebody"))
        guard case .object(let top) = try TennisJSON.read(JSONValue.self, from: file), case .list(let sessions)? = top["sessions"],
              case .object(let first)? = sessions.first else { return XCTFail("not a file of the format") }
        XCTAssertEqual(sessions.count, 2)
        XCTAssertEqual(first["duration_s"], .null)
        XCTAssertEqual(first["sync_status"], .null)
        XCTAssertEqual(top["answers"], .null)
        XCTAssertEqual(top["synthetic"], .bool(false))
        XCTAssertEqual(top["source"], .text("iphone"))
        XCTAssertEqual(top["schema"], .number(Double(TennisConfig.webSchema)))
    }

    /// Any JSON, so that a missing key and `null` are not taken for the same thing.
    private enum JSONValue: Decodable, Equatable {
        case null, bool(Bool), number(Double), text(String), list([JSONValue]), object([String: JSONValue])

        init(from decoder: Decoder) throws {
            let box = try decoder.singleValueContainer()
            if box.decodeNil() {
                self = .null
            } else if let value = try? box.decode(Bool.self) {
                self = .bool(value)
            } else if let value = try? box.decode(Double.self) {
                self = .number(value)
            } else if let value = try? box.decode(String.self) {
                self = .text(value)
            } else if let value = try? box.decode([JSONValue].self) {
                self = .list(value)
            } else {
                self = .object(try box.decode([String: JSONValue].self))
            }
        }
    }

    /// One unit in the last place kept: a number near a half may land on either side.
    private static let lastPlace: [String: Double] = [
        "curve": 1, "swing_dps": 1, "x": 0.01, "y": 0.01, "run_mps": 0.01, "depth_m": 0.01, "t": 0.001, "confidence": 0.001,
        "duration_s": 0.001, "film_s": 0.001, "film_paused_s": 0.001, "gap_s": 0.001, "start_s": 0.001, "end_s": 0.001
    ]

    private func compare(_ value: JSONValue, _ expected: JSONValue, _ path: String, key: String) {
        switch (value, expected) {
        case (.number(let mine), .number(let theirs)):
            XCTAssertEqual(mine, theirs, accuracy: (Self.lastPlace[key] ?? 0) + 1e-6, path)
        case (.list(let mine), .list(let theirs)):
            XCTAssertEqual(mine.count, theirs.count, path)
            for (index, pair) in zip(mine, theirs).enumerated() { compare(pair.0, pair.1, "\(path)[\(index)]", key: key) }
        case (.object(let mine), .object(let theirs)):
            XCTAssertEqual(mine.keys.sorted(), theirs.keys.sorted(), path)
            for (name, item) in theirs {
                if let own = mine[name] { compare(own, item, "\(path).\(name)", key: name) }
            }
        default:
            XCTAssertEqual(value, expected, path)
        }
    }
}
