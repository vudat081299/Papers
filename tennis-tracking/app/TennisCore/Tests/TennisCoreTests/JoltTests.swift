import Foundation
import XCTest
@testable import TennisCore

/// The fast samples around swings: from the sensor to a file that the iPhone has before it says that a session is here.
final class JoltTests: XCTestCase {
    private var folder: URL!
    private var motion: URL { MotionChunkWriter.folder(in: folder) }

    override func setUpWithError() throws { folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString) }
    override func tearDownWithError() throws { try? FileManager.default.removeItem(at: folder) }

    private final class FakeAccelerometer: FastAccelerometer, @unchecked Sendable {
        let isSupported: Bool
        private(set) var onSamples: (@Sendable ([FastSample]) -> Void)?
        private(set) var onFailure: (@Sendable (Error) -> Void)?
        private(set) var stops = 0

        init(isSupported: Bool = true) { self.isSupported = isSupported }
        func start(onSamples: @escaping @Sendable ([FastSample]) -> Void, onFailure: @escaping @Sendable (Error) -> Void) {
            (self.onSamples, self.onFailure) = (onSamples, onFailure)
        }
        func stop() { stops += 1 }
    }

    private func fast(_ seconds: Double, from start: Double) -> [FastSample] {
        (0..<Int(seconds * 800)).map { FastSample(t: start + Double($0) / 800, force: Vec3(x: Float($0 % 7), y: -1.5, z: 20)) }
    }

    /// Four seconds with a swing in the middle, given to a pipeline that shifts the clock by `shift`.
    private func record(_ sensor: FakeAccelerometer, shift: Double = 0, before finish: () -> Void = {}) async throws -> (manifest: MotionManifest, failures: Int) {
        let writer = try MotionChunkWriter(directory: folder, sessionID: "s", sampleRate: 100)
        let pipeline = RecordingPipeline(writer: writer, timeShift: shift, interval: 0.02, onProgress: { _ in }, onFailure: { XCTFail("\($0)") })
        let failures = Box<Error>()
        pipeline.start()
        pipeline.catchJolts(with: sensor) { failures.add($0) }
        _ = await pipeline.progress()
        for sample in still(4, from: 10, swings: [12]) {
            pipeline.buffer.append(t: sample.t, acc: .zero, gyro: sample.gyro, gravity: .zero, quaternion: (0, 0, 0, 1))
        }
        for second in 0..<4 { sensor.onSamples?(fast(1, from: 10 + Double(second))) }
        try await Task.sleep(nanoseconds: 100_000_000)
        finish()
        let manifest = try await pipeline.finish()
        return (manifest, failures.values.count)
    }

    func testAFileSurvivesBothWaysAndIsTheSameInPython() throws {
        // The same bytes as in `analysis/tests/test_jolts.py`.
        let jolt = Jolt(center: 12.5, samples: [FastSample(t: 12.25, force: Vec3(x: 1, y: -2, z: 0.5)), FastSample(t: 12.2515, force: Vec3(x: 100, y: 0, z: -16))])
        let hex = (JoltFile.header + JoltFile.encode(jolt)).map { String(format: "%02x", $0) }.joined()
        XCTAssertEqual(hex, "544a4c5401000800" + "0000000000002940" + "0000000000802840" + "02000000" + "e7fffe53" + "0000000200fc0001" + "4b00ff7f000000e0")
        let back = try JoltFile.decode(JoltFile.header + JoltFile.encode(jolt))
        XCTAssertEqual(back.map(\.center), [12.5])
        XCTAssertEqual(back[0].samples[0], jolt.samples[0])
        XCTAssertEqual(back[0].samples[1].t, 12.2515, accuracy: 1.1e-5)
        XCTAssertEqual(back[0].samples[1].force.x, 64, accuracy: 0.01, "the most the file can hold")
        XCTAssertThrowsError(try JoltFile.decode(Data("hello world".utf8)))
    }

    func testACutOffFileKeepsItsWholeSwings() throws {
        try FileManager.default.createDirectory(at: motion, withIntermediateDirectories: true)
        try JoltFile.append([Jolt(center: 1, samples: fast(0.1, from: 0.9))], in: motion)
        let whole = try XCTUnwrap(JoltFile.info(in: motion))
        try JoltFile.append([Jolt(center: 2, samples: fast(0.1, from: 1.9))], in: motion)
        let url = motion.appendingPathComponent(JoltFile.name)
        try Data(contentsOf: url).dropLast(5).write(to: url)
        XCTAssertNil(JoltFile.info(in: motion))
        XCTAssertEqual(JoltFile.close(in: motion), whole)
        try JoltFile.append([Jolt(center: 3, samples: fast(0.1, from: 2.9))], in: motion)
        XCTAssertEqual(try JoltFile.decode(Data(contentsOf: url)).map(\.center), [1, 3])
        try JoltFile.header.write(to: url)
        XCTAssertNil(JoltFile.close(in: motion))
        XCTAssertFalse(FileManager.default.fileExists(atPath: url.path))
    }

    /// An app Watch with 32-bit integers must not crash on it.
    func testAnImpossibleNumberOfSamplesEndsTheFile() throws {
        let one = JoltFile.encode(Jolt(center: 1, samples: fast(0.1, from: 0.9)))
        var damaged = one
        damaged.replaceSubrange(16..<20, with: [255, 255, 255, 255])
        XCTAssertEqual(try JoltFile.decode(JoltFile.header + one + damaged).map(\.center), [1])
    }

    func testOnlyTheMomentsAroundSureSwingsAreCut() {
        var catcher = JoltCatcher()
        XCTAssertTrue(catcher.cut([1], until: 9).isEmpty)
        catcher.add(fast(2, from: 10))
        XCTAssertTrue(catcher.cut([11.9], until: 20).isEmpty, "what comes after it is not here yet")
        XCTAssertTrue(catcher.cut([11], until: 11).isEmpty, "a later swing may still push it out")
        let found = catcher.cut([11, 11.9], until: 20)
        XCTAssertEqual(found.map(\.center), [11])
        XCTAssertEqual(found[0].samples.count, 481, accuracy: 1)
        XCTAssertEqual(found[0].samples[0].t, 10.65, accuracy: 0.002)
        catcher.add(fast(2, from: 11.5))
        XCTAssertEqual(catcher.cut([11, 11.9], until: 20).map(\.center), [11.9], "each one once, and no sample twice")
    }

    func testARecordingKeepsTheFastSamplesOfItsSwings() async throws {
        let sensor = FakeAccelerometer()
        let (manifest, failures) = try await record(sensor, shift: 100)
        XCTAssertEqual(manifest.jolts?.count, 1)
        XCTAssertEqual(manifest.sampleCount, 400)
        XCTAssertEqual([failures, sensor.stops], [0, 1])
        let data = try Data(contentsOf: motion.appendingPathComponent(JoltFile.name))
        XCTAssertEqual(manifest.jolts, JoltFile.info(data))
        let jolt = try XCTUnwrap(try JoltFile.decode(data).first)
        XCTAssertEqual(jolt.center, 112, accuracy: 0.011, "the clock of the session")
        XCTAssertEqual(jolt.samples[0].t, 111.65, accuracy: 0.02)
        XCTAssertEqual(try MotionChunkWriter.recover(directory: folder, sessionID: "s", sampleRate: 100), manifest, "nothing to rescue")
        try FileManager.default.removeItem(at: motion.appendingPathComponent(JoltFile.name))
        XCTAssertNil(try MotionChunkWriter.recover(directory: folder, sessionID: "s", sampleRate: 100).jolts, "a file that is gone must not be waited for")
    }

    func testARecordingGoesOnWithoutThem() async throws {
        let old = FakeAccelerometer(isSupported: false)
        let first = try await record(old)
        XCTAssertNil(old.onSamples)
        XCTAssertNil(first.manifest.jolts)
        XCTAssertEqual([first.manifest.sampleCount, first.failures, old.stops], [400, 0, 0])

        try FileManager.default.removeItem(at: folder)
        let failing = FakeAccelerometer()
        let second = try await record(failing) { (0..<3).forEach { _ in failing.onFailure?(CocoaError(.featureUnsupported)) } }
        XCTAssertEqual([second.manifest.sampleCount, second.failures, failing.stops], [400, 1, 1])
        XCTAssertEqual(second.manifest.jolts?.count, 1, "what was caught before stays")
    }

    func testTheSessionIsWholeOnlyWithTheFile() async throws {
        let store = SessionStore(root: folder)
        let info = SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right), id = info.sessionID
        try store.write(info, SessionStore.File.session, session: id)
        let writer = try MotionChunkWriter(directory: store.directory(id), sessionID: id, sampleRate: 100)
        try writer.append(still(1, from: 0))
        try writer.append([Jolt(center: 0.5, samples: fast(0.6, from: 0.2))])
        let manifest = try writer.finish()
        let sender = FakeSender(), queue = TransferQueue(store: store, sender: sender)
        try await queue.refresh()
        await queue.pump()
        XCTAssertEqual(sender.queued().map(\.kind), [.chunk, .manifest, .jolts], "the analysis does not wait for them")
        XCTAssertEqual(sender.queued().map { TransferMetadata(dictionary: $0.dictionary) }, sender.queued())
        await queue.pump()
        XCTAssertEqual(sender.sentCount, 3, "nothing twice")

        var ledger = TransferLedger()
        ledger.receiveManifest(manifest)
        _ = try ledger.receiveChunk(index: 0, data: Data(contentsOf: store.url(SessionStore.File.chunk(0), session: id)))
        XCTAssertTrue(ledger.hasMotion)
        XCTAssertFalse(ledger.isComplete)
        let data = try Data(contentsOf: store.url(SessionStore.File.jolts, session: id))
        XCTAssertThrowsError(try ledger.receiveJolts(data.dropLast()))
        XCTAssertTrue(try ledger.receiveJolts(data))
        XCTAssertFalse(try ledger.receiveJolts(data))
        XCTAssertTrue(ledger.isComplete)
    }
}
