import Foundation
import XCTest
@testable import TennisCore

/// Answers computed by the Python side. The tests skip only while the whole `fixtures/` folder is absent;
/// once it exists, a missing or unreadable file fails.
final class FixtureTests: XCTestCase {
    private static let folder = URL(fileURLWithPath: #filePath)
        .deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent()
        .deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("fixtures", isDirectory: true)

    private func load<T: Decodable>(_ type: T.Type, _ name: String) throws -> T {
        let files = (try? FileManager.default.contentsOfDirectory(atPath: Self.folder.path)) ?? []
        if !files.contains(where: { $0.hasSuffix(".json") }) {
            throw XCTSkip("No fixtures yet: run `python -m tennis_tracking fixtures`")
        }
        return try TennisJSON.read(type, from: Self.folder.appendingPathComponent(name))
    }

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

    func testPeaks() throws {
        struct Fixture: Decodable { struct Case: Decodable { let name: String; let t, dps: [Double]; let expected: [Int] }; let cases: [Case] }
        let cases = try load(Fixture.self, "peaks.json").cases
        XCTAssertFalse(cases.isEmpty)
        for item in cases { XCTAssertEqual(StrokeDetector.peaks(t: item.t, dps: item.dps), item.expected, item.name) }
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
        struct Fixture: Decodable { let cases: [Case]; let rate_noise: [Rate]; let swing_noise: [Swing] }
        let fixture = try load(Fixture.self, "unusual.json")
        XCTAssertFalse(fixture.cases.isEmpty)
        for item in fixture.cases {
            XCTAssertEqual(SessionSummary.unusual(value: item.value, noise: item.noise, history: item.history), item.expected, item.name)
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
}
