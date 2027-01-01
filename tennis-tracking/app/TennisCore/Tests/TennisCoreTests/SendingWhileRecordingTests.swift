import Foundation
import XCTest
@testable import TennisCore

/// Chunks that travel while the session is still recorded. Losing one is the worst that can happen here, so every test ends with
/// an iPhone that has the same bytes as the Watch.
final class SendingWhileRecordingTests: XCTestCase {
    private var root: URL!
    private var store: SessionStore { SessionStore(root: root) }
    private let info = SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right, startedAt: "2026-01-01T10:00:00Z")
    private var id: String { info.sessionID }
    private var folder: URL { store.directory(id) }

    override func setUpWithError() throws {
        root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try store.write(info, SessionStore.File.session, session: id)
    }

    override func tearDownWithError() throws { try FileManager.default.removeItem(at: root) }

    /// The iPhone: keeps files by the rule of `TransferInbox`.
    private final class Phone {
        var ledger = TransferLedger()
        var files: [Int: Data] = [:]
        var manifestData = Data()
        /// Files that were here already.
        var repeated = 0

        /// The ack, once everything is here.
        func receive(_ file: URL, _ metadata: TransferMetadata) throws -> SyncAck? {
            let data = try Data(contentsOf: file)
            switch metadata.kind {
            case .log: return nil
            case .jolts: _ = try ledger.receiveJolts(data)
            case .manifest:
                XCTAssertEqual(CRC32.checksum(data), metadata.crc32)
                ledger.receiveManifest(try TennisJSON.decode(MotionManifest.self, from: data))
                manifestData = data
            case .chunk:
                XCTAssertEqual(try MotionFile.info(data).crc32, metadata.crc32)
                XCTAssertEqual(try MotionFile.info(data).count, metadata.count)
                if try ledger.receiveChunk(index: metadata.index, data: data) { files[metadata.index] = data } else { repeated += 1 }
                guard ledger.promises(metadata.index) else { return nil }
            }
            guard let manifest = ledger.manifest, ledger.isComplete else { return nil }
            return SyncAck(sessionID: manifest.sessionID, sampleCount: manifest.sampleCount, manifestCRC32: CRC32.checksum(manifestData))
        }

        /// The app was closed: the ledger is made anew from the files.
        func restart() throws {
            ledger = TransferLedger()
            for (index, data) in files { _ = try ledger.receiveChunk(index: index, data: data) }
            if !manifestData.isEmpty { ledger.receiveManifest(try TennisJSON.decode(MotionManifest.self, from: manifestData)) }
        }
    }

    /// Carries files until none is left.
    private func deliver(_ sender: FakeSender, _ queue: TransferQueue, to phone: Phone) async throws {
        while true {
            while let (file, metadata) = sender.takeFirst() {
                let ack = try phone.receive(file, metadata)
                await queue.finished(metadata, delivered: true)
                if let ack { await queue.acknowledge(ack) }
            }
            await queue.pump()
            if sender.queued().isEmpty { return }
        }
    }

    private func assertSame(_ phone: Phone, line: UInt = #line) throws {
        let manifest = try XCTUnwrap(phone.ledger.manifest, line: line)
        XCTAssertTrue(phone.ledger.isComplete, line: line)
        for chunk in manifest.chunks {
            XCTAssertEqual(phone.files[chunk.index], try Data(contentsOf: store.url(SessionStore.File.chunk(chunk.index), session: id)), line: line)
        }
        XCTAssertEqual(phone.manifestData, try Data(contentsOf: store.url(SessionStore.File.manifest, session: id)), line: line)
    }

    private func newQueue(_ sender: FakeSender, recording: Bool = true) async -> TransferQueue {
        let queue = TransferQueue(store: store, sender: sender)
        if recording { await queue.setRecording(id) }
        return queue
    }

    /// Tells the queue of every closed chunk it has not heard of.
    private func report(_ writer: MotionChunkWriter, to queue: TransferQueue, from first: Int = 0) async {
        for chunk in writer.chunks.dropFirst(first) { await queue.add(chunk, of: info) }
        await queue.pump()
    }

    private func close(_ writer: MotionChunkWriter, _ queue: TransferQueue) async throws {
        _ = try writer.finish()
        await queue.setRecording(nil)
        try await queue.refresh()
        await queue.pump()
    }

    // MARK: -

    func testChunksGoFirstAndTheManifestLastWithoutSendingTwice() async throws {
        let (sender, phone) = (FakeSender(), Phone())
        let queue = await newQueue(sender)
        let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
        try writer.append(still(130, from: 0))
        await report(writer, to: queue)
        await report(writer, to: queue)
        XCTAssertEqual(sender.queued().map(\.item), [.chunk(0), .chunk(1)])
        XCTAssertEqual(sender.queued().map(\.count), [6000, 6000])
        XCTAssertTrue(sender.queued().allSatisfy { $0.session == info })
        var items = await queue.items()
        XCTAssertEqual(items, [], "the list shows finished sessions only")
        try await deliver(sender, queue, to: phone)
        XCTAssertFalse(phone.ledger.isComplete)
        do { try await queue.delete(id); XCTFail("deleted while it is recorded") } catch {}

        try await close(writer, queue)
        XCTAssertEqual(sender.queued().map(\.item), [.chunk(2), .manifest])
        items = await queue.items()
        XCTAssertEqual(items.map(\.waitingFiles), [2])
        XCTAssertEqual(items.map(\.share).first ?? 0, 120.0 / 130, accuracy: 0.001)
        try await deliver(sender, queue, to: phone)
        XCTAssertEqual(sender.sentCount, 4)
        XCTAssertEqual(phone.repeated, 0)
        try assertSame(phone)
        items = await queue.items()
        XCTAssertEqual(items.map(\.state), [.acknowledged])
    }

    func testStopWhileAChunkIsOnItsWay() async throws {
        let (sender, phone) = (FakeSender(), Phone())
        let queue = await newQueue(sender)
        let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
        try writer.append(still(130, from: 0))
        await report(writer, to: queue)
        try await close(writer, queue)
        XCTAssertEqual(sender.queued().map(\.item), [.chunk(0), .chunk(1), .chunk(2), .manifest])
        // The report of a chunk that comes after Stop changes nothing.
        await queue.add(writer.chunks[1], of: info)
        await queue.pump()
        XCTAssertEqual(sender.sentCount, 4)
        try await deliver(sender, queue, to: phone)
        XCTAssertEqual(sender.sentCount, 4)
        try assertSame(phone)
    }

    func testAFailedTransferIsOfferedAgain() async throws {
        let (sender, phone) = (FakeSender(), Phone())
        let queue = await newQueue(sender)
        let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
        try writer.append(still(61, from: 0))
        await report(writer, to: queue)
        let lost = try XCTUnwrap(sender.takeFirst())
        await queue.finished(lost.1, delivered: false)
        await queue.pump()
        XCTAssertEqual(sender.queued().map(\.item), [.chunk(0)])
        try await close(writer, queue)
        try await deliver(sender, queue, to: phone)
        try assertSame(phone)
    }

    /// Both ways out of a crash: the recording goes on, or it is only closed.
    func testAfterACrashNothingIsSentTwiceAndNothingIsMissing() async throws {
        for goesOn in [true, false] {
            try? FileManager.default.removeItem(at: folder.appendingPathComponent("motion"))
            try? FileManager.default.removeItem(at: store.url(TransferQueue.outboxFile, session: id))
            let (sender, phone) = (FakeSender(), Phone())
            do {
                let queue = await newQueue(sender)
                let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
                try writer.append(still(190, from: 0))
                await report(writer, to: queue)
                // Two are there, the third is still held by the system when the app dies.
                for _ in 0..<2 {
                    let (file, metadata) = try XCTUnwrap(sender.takeFirst())
                    _ = try phone.receive(file, metadata)
                    await queue.finished(metadata, delivered: true)
                }
            }
            let queue = await newQueue(sender, recording: goesOn)
            if goesOn {
                let writer = try MotionChunkWriter(resuming: folder, sessionID: id, sampleRate: 100)
                await report(writer, to: queue)
                XCTAssertEqual(sender.queued().map(\.item), [.chunk(2), .chunk(3)], "the open chunk was closed by going on")
                try writer.append(still(70, from: 250, seq: writer.nextSeq))
                await report(writer, to: queue, from: 4)
                try await close(writer, queue)
            } else {
                let rescued = try await queue.refresh()
                XCTAssertEqual(rescued, [id])
                await queue.pump()
            }
            try await deliver(sender, queue, to: phone)
            XCTAssertEqual(phone.repeated, 0)
            XCTAssertEqual(sender.sentCount, goesOn ? 7 : 5)
            try assertSame(phone)
            let states = await queue.items().map(\.state)
            XCTAssertEqual(states, [.acknowledged])
        }
    }

    /// Stopped, sent and acknowledged, then recorded again while the iPhone app is closed in between.
    func testGoingOnWithAnAcknowledgedSession() async throws {
        let (sender, phone) = (FakeSender(), Phone())
        let queue = await newQueue(sender)
        var writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
        try writer.append(still(70, from: 0))
        try await close(writer, queue)
        try await deliver(sender, queue, to: phone)
        XCTAssertEqual(sender.sentCount, 3)

        await queue.setRecording(id)
        writer = try MotionChunkWriter(resuming: folder, sessionID: id, sampleRate: 100)
        await report(writer, to: queue)
        XCTAssertEqual(sender.sentCount, 3, "the iPhone has these")
        do { try await queue.delete(id); XCTFail("the old ack is not for the longer recording") } catch {}
        try writer.append(still(65, from: 100, seq: writer.nextSeq))
        await report(writer, to: queue, from: 2)
        let (file, metadata) = try XCTUnwrap(sender.takeFirst())
        XCTAssertNil(try phone.receive(file, metadata), "nothing to acknowledge before the new manifest")
        await queue.finished(metadata, delivered: true)
        try phone.restart()

        try await close(writer, queue)
        try await deliver(sender, queue, to: phone)
        XCTAssertEqual(phone.repeated, 0)
        XCTAssertEqual(sender.sentCount, 6)
        try assertSame(phone)
    }

    /// Hours of them would hold up a Start on a Watch that has just opened the app.
    func testChunksTheIPhoneHasAreNotReadAgain() async throws {
        let (sender, phone) = (FakeSender(), Phone())
        let queue = await newQueue(sender)
        let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
        try writer.append(still(70, from: 0))
        try await close(writer, queue)
        try await deliver(sender, queue, to: phone)
        // Whoever reads it calls it damaged.
        let chunk = store.url(SessionStore.File.chunk(0), session: id)
        try Data("x".utf8).write(to: chunk)
        let later = await newQueue(sender, recording: false)
        let rescued = try await later.refresh()
        XCTAssertEqual(rescued, [])
        let items = await later.items()
        XCTAssertEqual(items.map(\.state), [.acknowledged])
        XCTAssertEqual(items.map(\.sampleCount), [7000])
        await later.pump()
        XCTAssertTrue(sender.queued().isEmpty)
    }

    /// Files of the earlier recording that finish late must not stand for the new ones.
    func testLateNewsOfAnOlderFileDoesNotCount() async throws {
        let (sender, phone) = (FakeSender(), Phone())
        let queue = await newQueue(sender)
        var writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
        try writer.append(still(10, from: 0))
        try await close(writer, queue)
        let old = sender.queued()
        XCTAssertEqual(old.map(\.item), [.chunk(0), .manifest])
        await queue.setRecording(id)
        writer = try MotionChunkWriter(resuming: folder, sessionID: id, sampleRate: 100)
        try writer.append(still(10, from: 20, seq: writer.nextSeq))
        try await close(writer, queue)
        await queue.finished(old[1], delivered: true)
        var wrong = old[0]
        wrong.crc32 ^= 1
        await queue.finished(wrong, delivered: true)
        let sent = await queue.items().first?.sentBytes
        XCTAssertEqual(sent, 0)
        try await deliver(sender, queue, to: phone)
        try assertSame(phone)
    }

    /// The iPhone lost a file and asks again, once while the Watch records and once before the restarted app has reported a chunk.
    func testSendingAgainWhileRecording() async throws {
        let (sender, phone) = (FakeSender(), Phone())
        var queue = await newQueue(sender)
        let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
        try writer.append(still(130, from: 0))
        await report(writer, to: queue)
        try await deliver(sender, queue, to: phone)
        await queue.sendAgain(id)
        XCTAssertEqual(sender.queued().map(\.item), [.chunk(0), .chunk(1)])
        try await deliver(sender, queue, to: phone)
        XCTAssertEqual(phone.repeated, 2)

        queue = await newQueue(sender)
        await queue.sendAgain(id)
        await report(writer, to: queue)
        XCTAssertEqual(sender.queued().map(\.item), [.chunk(0), .chunk(1)])
        try await close(writer, queue)
        try await deliver(sender, queue, to: phone)
        try assertSame(phone)
    }

    /// News of a transfer that ended while the app was closed comes before anything was read from the disk.
    func testNewsBeforeTheFirstRefreshIsKept() async throws {
        let sender = FakeSender()
        let queue = await newQueue(sender)
        let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
        try writer.append(still(61, from: 0))
        await report(writer, to: queue)
        let metadata = try XCTUnwrap(sender.takeFirst()).1
        let restarted = TransferQueue(store: store, sender: sender)
        await restarted.finished(metadata, delivered: true)
        try await restarted.refresh()
        await restarted.pump()
        XCTAssertEqual(sender.queued().map(\.item), [.chunk(1), .manifest])
    }

    // MARK: Watched live

    /// Somebody opens and closes the live screen again and again.
    func testChunksWaitWhileSomebodyWatches() async throws {
        let (sender, phone) = (FakeSender(), Phone())
        let queue = await newQueue(sender)
        let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
        try writer.append(still(61, from: 0))
        await report(writer, to: queue)
        XCTAssertEqual(sender.queued().map(\.item), [.chunk(0)])
        var told = 1
        for round in 1...4 {
            await queue.setLive(id)
            XCTAssertEqual(sender.queued().map(\.item), [.chunk(told - 1)], "the one on its way is left alone")
            try writer.append(still(120, from: Double(round * 120 - 59), seq: writer.nextSeq))
            await report(writer, to: queue, from: told)
            await queue.setLive(id)
            // The one on its way arrives, or fails and has to wait like the others.
            let (file, metadata) = try XCTUnwrap(sender.takeFirst())
            if round != 2 { _ = try phone.receive(file, metadata) }
            await queue.finished(metadata, delivered: round != 2)
            await queue.pump()
            XCTAssertTrue(sender.queued().isEmpty)
            await queue.setLive(nil)
            XCTAssertEqual(sender.queued().count, round == 2 ? 3 : 2, "nothing else has to happen before they go")
            told = writer.chunks.count
            while sender.queued().count > 1 {
                let (file, metadata) = try XCTUnwrap(sender.takeFirst())
                _ = try phone.receive(file, metadata)
                await queue.finished(metadata, delivered: true)
            }
        }
        try await close(writer, queue)
        try await deliver(sender, queue, to: phone)
        XCTAssertEqual(phone.repeated, 0)
        try assertSame(phone)
    }

    func testStopWhileSomebodyWatchesSendsEverything() async throws {
        let (sender, phone) = (FakeSender(), Phone())
        let queue = await newQueue(sender)
        await queue.setLive(id)
        let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
        try writer.append(still(130, from: 0))
        await report(writer, to: queue)
        XCTAssertEqual(sender.sentCount, 0)
        try await close(writer, queue)
        XCTAssertEqual(sender.queued().map(\.item), [.chunk(0), .chunk(1), .chunk(2), .manifest])
        // Late news that somebody watches this session, and a watcher that never says goodbye.
        await queue.setLive(nil)
        await queue.setLive(id)
        await queue.pump()
        try await deliver(sender, queue, to: phone)
        try assertSame(phone)
    }

    /// The app is closed while somebody watches: the restarted one sends at once, whether it goes on recording or not.
    func testAClosedAppForgetsTheWatcher() async throws {
        for goesOn in [true, false] {
            try? FileManager.default.removeItem(at: folder.appendingPathComponent("motion"))
            try? FileManager.default.removeItem(at: store.url(TransferQueue.outboxFile, session: id))
            let (sender, phone) = (FakeSender(), Phone())
            do {
                let queue = await newQueue(sender)
                await queue.setLive(id)
                let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
                try writer.append(still(130, from: 0))
                await report(writer, to: queue)
                XCTAssertEqual(sender.sentCount, 0)
            }
            let queue = await newQueue(sender, recording: goesOn)
            if goesOn {
                let writer = try MotionChunkWriter(resuming: folder, sessionID: id, sampleRate: 100)
                await report(writer, to: queue)
                XCTAssertEqual(sender.sentCount, 3)
                await queue.setLive(id)
                try writer.append(still(70, from: 200, seq: writer.nextSeq))
                await report(writer, to: queue, from: 3)
                XCTAssertEqual(sender.sentCount, 3)
                try await close(writer, queue)
            } else {
                try await queue.refresh()
                await queue.pump()
            }
            try await deliver(sender, queue, to: phone)
            XCTAssertEqual(phone.repeated, 0)
            try assertSame(phone)
        }
    }

    func testAChunkThatChangedOnTheDiskIsNotSentAsTheOldOne() async throws {
        let (sender, phone) = (FakeSender(), Phone())
        let queue = await newQueue(sender)
        let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
        try writer.append(still(190, from: 0))
        await report(writer, to: queue)
        try await deliver(sender, queue, to: phone)
        // The app dies, chunk 1 is damaged on the disk: chunk 2 takes its number when the session is closed.
        var data = try Data(contentsOf: store.url(SessionStore.File.chunk(1), session: id))
        data[100] ^= 1
        try data.write(to: store.url(SessionStore.File.chunk(1), session: id))
        let restarted = await newQueue(sender, recording: false)
        try await restarted.refresh()
        await restarted.pump()
        XCTAssertEqual(sender.queued().map(\.item), [.chunk(1), .chunk(2), .manifest], "chunk 0 is still the same")
        try await deliver(sender, restarted, to: phone)
        try assertSame(phone)
        XCTAssertNotNil(phone.files[1])
    }

    func testAnOutboxOfAnOlderVersionIsUnderstood() async throws {
        let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
        try writer.append(still(61, from: 0))
        let manifest = try writer.finish()
        let data = try Data(contentsOf: store.url(SessionStore.File.manifest, session: id))
        let old: [String: Any] = ["sessionID": id, "sampleCount": manifest.sampleCount, "manifestCRC32": CRC32.checksum(data), "chunks": [0, 1],
                                  "delivered": [["chunk": ["_0": 0]], ["manifest": [String: String]()]], "isAcknowledged": false]
        try JSONSerialization.data(withJSONObject: old).write(to: store.url(TransferQueue.outboxFile, session: id))
        let sender = FakeSender()
        let queue = await newQueue(sender, recording: false)
        try await queue.refresh()
        await queue.pump()
        XCTAssertEqual(sender.queued().map(\.item), [.chunk(1)])
    }

    /// A start that failed leaves nothing to send, and its folder is gone.
    func testAnAbandonedStartLeavesNothing() async throws {
        let sender = FakeSender()
        let queue = await newQueue(sender)
        let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
        try writer.append(still(61, from: 0))
        await queue.add(writer.chunks[0], of: info)
        try store.delete(session: id)
        await queue.setRecording(nil)
        await queue.pump()
        XCTAssertEqual(sender.sentCount, 0)
        try await queue.refresh()
        let items = await queue.items()
        XCTAssertEqual(items, [])
    }

    func testTheManifestOfAnEarlierStopDoesNotThrowNewChunksAway() throws {
        let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
        try writer.append(still(5, from: 0))
        let first = try writer.finish()
        let again = try MotionChunkWriter(resuming: folder, sessionID: id, sampleRate: 100)
        try again.append(still(5, from: 10, seq: again.nextSeq))
        let second = try again.finish()
        var ledger = TransferLedger()
        for index in [1, 0] { XCTAssertTrue(try ledger.receiveChunk(index: index, data: Data(contentsOf: store.url(SessionStore.File.chunk(index), session: id)))) }
        ledger.receiveManifest(first)
        XCTAssertTrue(ledger.isComplete)
        XCTAssertFalse(ledger.promises(1))
        ledger.receiveManifest(second)
        XCTAssertTrue(ledger.isComplete, "chunk 1 came before its manifest")
    }

    func testMotionStopsAtTheLastChunkOfTheManifest() throws {
        let writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 100)
        try writer.append(still(5, from: 0))
        _ = try writer.finish()
        try MotionFile.encode(still(5, from: 10, seq: 500), chunkIndex: 1).write(to: store.url(SessionStore.File.chunk(1), session: id))
        XCTAssertEqual(try store.motion(session: id).count, 500)
    }

    /// Any order of sending, failing, crashing, stopping and asking again: at the end the iPhone has the same bytes.
    func testAnyOrderOfEventsEndsWithTheWholeSession() async throws {
        for seed in UInt64(1)...60 {
            var random = SplitMix64(seed: seed)
            func dice(_ sides: UInt64) -> Int { Int(random.next() % sides) }
            try? FileManager.default.removeItem(at: folder)
            try store.write(info, SessionStore.File.session, session: id)
            let (sender, phone) = (FakeSender(), Phone())
            var queue = await newQueue(sender)
            var writer = try MotionChunkWriter(directory: folder, sessionID: id, sampleRate: 5)
            var now = 0.0
            func carry() async throws {
                guard let (file, metadata) = sender.takeFirst() else { return }
                // The Watch app may be closed before it hears that a file arrived.
                let (arrives, isHeard) = (dice(4) > 0, dice(5) > 0)
                let ack = arrives ? try phone.receive(file, metadata) : nil
                if isHeard { await queue.finished(metadata, delivered: arrives) }
                if let ack, dice(3) > 0 { await queue.acknowledge(ack) }
            }
            for _ in 0..<30 {
                switch dice(9) {
                case 0...3:
                    let length = Double(20 + dice(100))
                    try writer.append(still(length, from: now, seq: writer.nextSeq, rate: 5))
                    now += length + Double(dice(2))
                    await report(writer, to: queue)
                case 4, 5: try await carry()
                case 6:
                    queue = await newQueue(sender)
                    writer = try MotionChunkWriter(resuming: folder, sessionID: id, sampleRate: 5)
                    await report(writer, to: queue)
                // An empty recording is thrown away at Stop, and nobody can go on with it.
                case 7 where writer.nextSeq > 0:
                    try await close(writer, queue)
                    try await carry()
                    await queue.setRecording(id)
                    writer = try MotionChunkWriter(resuming: folder, sessionID: id, sampleRate: 5)
                    await report(writer, to: queue)
                default:
                    if dice(2) == 0 { try phone.restart() } else { await queue.sendAgain(id) }
                }
            }
            try await close(writer, queue)
            try await deliver(sender, queue, to: phone)
            try assertSame(phone)
            let state = await queue.items().first?.state
            XCTAssertEqual(state, .acknowledged, "seed \(seed)")
        }
    }
}
