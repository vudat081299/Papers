import Foundation
import XCTest
@testable import TennisCore

private final class FakeSender: FileSender, @unchecked Sendable {
    private let lock = NSLock()
    private var files: [(URL, TransferMetadata)] = []
    private var ready = true
    private(set) var sentCount = 0

    var canSend: Bool { get { lock.withLock { ready } } set { lock.withLock { ready = newValue } } }
    func queued() -> [TransferMetadata] { lock.withLock { files.map(\.1) } }
    func send(_ file: URL, metadata: TransferMetadata) { lock.withLock { files.append((file, metadata)); sentCount += 1 } }
    func cancel(sessionID: String) { lock.withLock { files.removeAll { $0.1.sessionID == sessionID } } }
    func takeFirst() -> (URL, TransferMetadata)? { lock.withLock { files.isEmpty ? nil : files.removeFirst() } }
}

private final class Box<T>: @unchecked Sendable {
    private let lock = NSLock()
    private var stored: [T] = []
    func add(_ value: T) { lock.withLock { stored.append(value) } }
    var values: [T] { lock.withLock { stored } }
}

final class RecordingTests: XCTestCase {
    private var root: URL!
    private var store: SessionStore { SessionStore(root: root) }

    override func setUpWithError() throws {
        root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
    }

    override func tearDownWithError() throws { try FileManager.default.removeItem(at: root) }

    private func session(_ started: String = "2026-01-01T10:00:00Z") throws -> SessionInfo {
        let info = SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right, startedAt: started)
        try store.write(info, SessionStore.File.session, session: info.sessionID)
        return info
    }

    private func record(_ info: SessionInfo, seconds: Double, close: Bool = true) throws {
        let writer = try MotionChunkWriter(directory: store.directory(info.sessionID), sessionID: info.sessionID, sampleRate: 100)
        try writer.append((0..<Int(seconds * 100)).map {
            MotionSample(t: 50 + Double($0) / 100, seq: UInt32($0), acc: .zero, gyro: .zero, gravity: .zero, quat: .zero)
        })
        if close { _ = try writer.finish() }
    }

    func testBufferNumbersFlagsAndFlipsTheQuaternion() {
        let buffer = SampleBuffer()
        buffer.append(t: 1, acc: .zero, gyro: Vec3(x: 34.8, y: 0, z: 0), gravity: .zero, quaternion: (0.5, -0.5, 0.5, -0.5))
        buffer.append(t: 2, acc: .zero, gyro: .zero, gravity: .zero, quaternion: (0.5, 0.5, 0.5, 0.5))
        let samples = buffer.drain()
        XCTAssertEqual(samples.map(\.seq), [0, 1])
        XCTAssertEqual(samples.map(\.flags), [MotionSample.gyroLimitFlag, 0])
        XCTAssertEqual(samples[0].quat, Vec3(x: -0.5, y: 0.5, z: -0.5))
        XCTAssertEqual(samples[0].quatW, 0.5, accuracy: 1e-6)
        XCTAssertTrue(buffer.drain().isEmpty)
        XCTAssertEqual(buffer.receivedCount, 2)
    }

    func testPipelineWritesWhileRecordingAndLosesNothingAtTheEnd() async throws {
        let info = try session()
        let writer = try MotionChunkWriter(directory: store.directory(info.sessionID), sessionID: info.sessionID, sampleRate: 100)
        let progress = Box<RecordingProgress>()
        let failures = Box<String>()
        let pipeline = RecordingPipeline(writer: writer, interval: 0.05, onProgress: { progress.add($0) },
                                         onFailure: { failures.add("\($0)") })
        pipeline.start()
        for i in 0..<200 {
            pipeline.buffer.append(t: Double(i) / 100 + (i >= 100 ? 0.5 : 0), acc: .zero, gyro: .zero, gravity: .zero,
                                   quaternion: (0, 0, 0, 1))
            if i % 20 == 0 { try await Task.sleep(nanoseconds: 20_000_000) }
        }
        pipeline.mark(at: 1.5)
        let manifest = try await pipeline.finish()
        XCTAssertEqual(manifest.sampleCount, 200)
        XCTAssertEqual(manifest.gaps.map(\.afterSeq), [99])
        XCTAssertEqual(manifest.marks, [1.5])
        XCTAssertEqual(failures.values, [])
        XCTAssertGreaterThan(progress.values.count, 1)
        XCTAssertGreaterThan(progress.values.last?.rateHz ?? 0, 0)
        XCTAssertEqual(try store.motion(session: info.sessionID).map(\.seq), Array(0..<200))
    }

    func testPipelineReportsAFailedWriteOnceAndStillCloses() async throws {
        let info = try session()
        let folder = store.directory(info.sessionID)
        let writer = try MotionChunkWriter(directory: folder, sessionID: info.sessionID, sampleRate: 100)
        try writer.append([MotionSample(t: 0, seq: 0, acc: .zero, gyro: .zero, gravity: .zero, quat: .zero)])
        // A folder where the next chunk should go makes its creation fail.
        try FileManager.default.createDirectory(at: folder.appendingPathComponent("motion/chunk-00001.tmot"),
                                                withIntermediateDirectories: true)
        let failures = Box<String>()
        let pipeline = RecordingPipeline(writer: writer, interval: 0.02, onProgress: { _ in }, onFailure: { failures.add("\($0)") })
        pipeline.start()
        pipeline.buffer.append(t: 70, acc: .zero, gyro: .zero, gravity: .zero, quaternion: (0, 0, 0, 1))
        try await Task.sleep(nanoseconds: 300_000_000)
        XCTAssertEqual(failures.values.count, 1)
        let manifest = try await pipeline.finish()
        XCTAssertEqual(manifest.sampleCount, 1)
        XCTAssertEqual(manifest.gaps, [])
    }

    func testQueueSendsManifestLastAndDeletesOnlyAfterTheAck() async throws {
        let info = try session()
        let id = info.sessionID
        try record(info, seconds: 125)
        let sender = FakeSender()
        sender.canSend = false
        let queue = TransferQueue(store: store, sender: sender)
        let rescued = try await queue.refresh()
        XCTAssertEqual(rescued, [])
        await queue.pump()
        XCTAssertEqual(sender.sentCount, 0)
        sender.canSend = true
        await queue.pump()
        await queue.pump()
        XCTAssertEqual(sender.queued().map(\.item), [.chunk(0), .chunk(1), .chunk(2), .manifest])
        XCTAssertTrue(sender.queued().allSatisfy { $0.session == info })

        // The iPhone side, with the second file failing on the way.
        var ledger = TransferLedger()
        var ack: SyncAck?
        var round = 0
        while let (file, metadata) = sender.takeFirst() {
            round += 1
            let isDelivered = round != 2
            await queue.finished(metadata, delivered: isDelivered)
            if isDelivered {
                let data = try Data(contentsOf: file)
                if metadata.kind == .manifest {
                    XCTAssertEqual(CRC32.checksum(data), metadata.crc32)
                    ledger.receiveManifest(try TennisJSON.decode(MotionManifest.self, from: data))
                } else {
                    XCTAssertTrue(try ledger.receiveChunk(index: metadata.index, data: data))
                    XCTAssertEqual(ledger.received[metadata.index]?.crc32, metadata.crc32)
                }
            }
            if sender.queued().isEmpty { await queue.pump() }
            if let manifest = ledger.manifest, ledger.isComplete {
                let data = try Data(contentsOf: store.url(SessionStore.File.manifest, session: id))
                ack = SyncAck(sessionID: id, sampleCount: manifest.sampleCount, manifestCRC32: CRC32.checksum(data))
            }
        }
        XCTAssertEqual(round, 5)
        var state = await queue.items().first?.state
        XCTAssertEqual(state, .waitingForAck)
        do { try await queue.delete(id); XCTFail("deleted without an ack") } catch {}

        // Restart of the app between delivery and ack.
        let restarted = TransferQueue(store: store, sender: sender)
        try await restarted.refresh()
        await restarted.pump()
        XCTAssertEqual(sender.sentCount, 5)
        await restarted.sendAgain(id)
        XCTAssertEqual(sender.sentCount, 9)

        var wrong = try XCTUnwrap(ack)
        wrong.sampleCount += 1
        let wrongMatched = await restarted.acknowledge(wrong)
        XCTAssertFalse(wrongMatched)
        let matched = await restarted.acknowledge(try XCTUnwrap(ack))
        XCTAssertTrue(matched)
        XCTAssertTrue(sender.queued().isEmpty)
        state = await restarted.items().first?.state
        XCTAssertEqual(state, .acknowledged)
        try await restarted.delete(id)
        XCTAssertFalse(FileManager.default.fileExists(atPath: store.directory(id).path))
        let left = await restarted.items()
        XCTAssertEqual(left, [])
    }

    func testRefreshRescuesSkipsAndDropsEmptySessions() async throws {
        let crashed = try session("2026-01-01T10:00:00Z")
        try record(crashed, seconds: 5, close: false)
        let empty = try session("2026-01-01T11:00:00Z")
        let active = try session("2026-01-01T12:00:00Z")
        try record(active, seconds: 3, close: false)
        let broken = try session("2026-01-01T13:00:00Z")
        try record(broken, seconds: 1)
        try Data(repeating: 1, count: 200).write(to: store.url(SessionStore.File.chunk(0), session: broken.sessionID))

        let queue = TransferQueue(store: store, sender: FakeSender())
        let rescued = try await queue.refresh(active: active.sessionID)
        XCTAssertEqual(rescued, [crashed.sessionID])
        let items = await queue.items()
        XCTAssertEqual(items.map(\.id), [broken.sessionID, crashed.sessionID])
        XCTAssertEqual(items.map(\.state), [.damaged, .sending])
        XCTAssertEqual(items[1].sampleCount, 500)
        XCTAssertFalse(FileManager.default.fileExists(atPath: store.directory(empty.sessionID).path))
        XCTAssertFalse(FileManager.default.fileExists(atPath: store.url(SessionStore.File.manifest, session: active.sessionID).path))
    }

    /// A refresh queued before Start may run after it; it must not touch the file being written.
    func testLateRefreshLeavesTheRunningRecordingAlone() async throws {
        let running = try session("2026-01-01T12:00:00Z")
        try record(running, seconds: 3, close: false)
        let queue = TransferQueue(store: store, sender: FakeSender())
        await queue.setRecording(running.sessionID)
        let rescued = try await queue.refresh(active: nil)
        XCTAssertEqual(rescued, [])
        XCTAssertTrue(FileManager.default.fileExists(atPath: store.directory(running.sessionID).path))
        XCTAssertFalse(FileManager.default.fileExists(atPath: store.url(SessionStore.File.manifest, session: running.sessionID).path))

        await queue.setRecording(nil)
        let later = try await queue.refresh(active: nil)
        XCTAssertEqual(later, [running.sessionID])
    }
}
