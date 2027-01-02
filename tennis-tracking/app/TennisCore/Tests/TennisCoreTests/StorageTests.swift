import Foundation
import XCTest
@testable import TennisCore

private func samples(_ count: Int, from start: Double = 1000, seq: UInt32 = 0, rate: Double = 100) -> [MotionSample] {
    (0..<count).map { i in
        MotionSample(t: start + Double(i) / rate, seq: seq + UInt32(i), acc: Vec3(x: Float(i), y: 0, z: 1),
                     gyro: Vec3(x: 0, y: Float(i) / 7, z: 0), gravity: Vec3(x: 0, y: 0, z: -1), quat: .zero)
    }
}

private let id = "11111111-2222-3333-4444-555555555555"

final class StorageTests: XCTestCase {
    private var root: URL!
    private var session: URL { root.appendingPathComponent(id) }
    private var motion: URL { session.appendingPathComponent("motion") }
    private var store: SessionStore { SessionStore(root: root) }

    override func setUpWithError() throws {
        root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
    }

    override func tearDownWithError() throws { try FileManager.default.removeItem(at: root) }

    private func writer() throws -> MotionChunkWriter {
        try MotionChunkWriter(directory: session, sessionID: id, sampleRate: 100)
    }

    private func chunk(_ index: Int) -> URL { motion.appendingPathComponent(MotionFile.fileName(index)) }

    func testCRCKnownValue() {
        XCTAssertEqual(CRC32.checksum(Data("123456789".utf8)), 0xCBF4_3926)
        XCTAssertEqual(CRC32.update(CRC32.checksum(Data("1234".utf8)), with: Data("56789".utf8)), 0xCBF4_3926)
    }

    func testRecordingSplitsIntoChunksAndReadsBack() throws {
        let all = samples(12_500)
        let writer = try writer()
        for start in stride(from: 0, to: all.count, by: 100) { try writer.append(Array(all[start..<min(start + 100, all.count)])) }
        writer.addMark(1003.5)
        let manifest = try writer.finish()
        XCTAssertEqual(manifest.chunks.map(\.count), [6000, 6000, 500])
        XCTAssertEqual(manifest.chunks.map(\.index), [0, 1, 2])
        XCTAssertEqual(manifest.sampleCount, 12_500)
        XCTAssertEqual(manifest.marks, [1003.5])
        XCTAssertTrue(manifest.gaps.isEmpty)
        XCTAssertEqual(try XCTUnwrap(manifest.measuredRate), 100, accuracy: 1e-6)
        XCTAssertEqual(try store.motion(session: id), all)
        XCTAssertEqual(try store.read(MotionManifest.self, SessionStore.File.manifest, session: id), manifest)
        for info in manifest.chunks { XCTAssertEqual(try MotionFile.info(Data(contentsOf: chunk(info.index))), info) }
        XCTAssertThrowsError(try writer.append(samples(1))) { XCTAssertEqual($0 as? MotionWriterError, .finished) }
        XCTAssertThrowsError(try self.writer()) { XCTAssertEqual($0 as? MotionWriterError, .alreadyRecorded) }
    }

    func testOneBigAppendGivesTheSameChunks() throws {
        let writer = try writer()
        try writer.append(samples(12_500))
        XCTAssertEqual(try writer.finish().chunks.map(\.count), [6000, 6000, 500])
    }

    func testGapsAreFlaggedAndListed() throws {
        let writer = try writer()
        try writer.append(samples(100))
        try writer.append(samples(100, from: 1001.2, seq: 100))
        // 0.05 s after the last sample, up to rounding: long, but not a gap.
        try writer.append(samples(10, from: 1002.19 + 0.0499, seq: 200))
        let manifest = try writer.finish()
        XCTAssertEqual(manifest.gaps.map(\.afterSeq), [99])
        XCTAssertEqual(manifest.gaps[0].seconds, 0.21, accuracy: 1e-9)
        let flagged = try store.motion(session: id).filter { $0.flags & MotionSample.gapFlag != 0 }
        XCTAssertEqual(flagged.map(\.seq), [100])
    }

    func testGapAcrossAChunkBoundary() throws {
        let writer = try writer()
        try writer.append(samples(100))
        try writer.append(samples(100, from: 1070, seq: 100))
        let manifest = try writer.finish()
        XCTAssertEqual(manifest.chunks.count, 2)
        XCTAssertEqual(manifest.gaps.map(\.afterSeq), [99])
    }

    func testRepeatedTimestampsAreDropped() throws {
        let writer = try writer()
        try writer.append(samples(10) + samples(3) + samples(10, from: 1000.1, seq: 10))
        XCTAssertEqual(try writer.finish().sampleCount, 20)
    }

    func testRecoverAfterACrash() throws {
        let all = samples(6_300)
        do {
            let writer = try writer()
            try writer.append(all)
            writer.addMark(1010)
        }
        // The kill came while a sample was being written.
        let handle = try FileHandle(forWritingTo: chunk(1))
        try handle.seekToEnd()
        try handle.write(contentsOf: Data(repeating: 7, count: 40))
        try handle.close()
        XCTAssertFalse(FileManager.default.fileExists(atPath: motion.appendingPathComponent("manifest.json").path))
        XCTAssertEqual(try MotionFile.decode(Data(contentsOf: chunk(1))).count, 300)
        XCTAssertThrowsError(try MotionFile.info(Data(contentsOf: chunk(1)))) { XCTAssertEqual($0 as? MotionFileError, .notClosed) }

        let manifest = try MotionChunkWriter.recover(directory: session, sessionID: id, sampleRate: 100)
        XCTAssertEqual(manifest.chunks.map(\.count), [6000, 300])
        XCTAssertEqual(manifest.marks, [1010])
        XCTAssertEqual(manifest.lastT, all.last?.t)
        XCTAssertEqual(try store.motion(session: id), all)
        XCTAssertEqual(try MotionFile.info(Data(contentsOf: chunk(1))), manifest.chunks[1])

        let bytes = try Data(contentsOf: motion.appendingPathComponent("manifest.json"))
        XCTAssertEqual(try MotionChunkWriter.recover(directory: session, sessionID: id, sampleRate: 100), manifest)
        XCTAssertEqual(try Data(contentsOf: motion.appendingPathComponent("manifest.json")), bytes)
    }

    /// The clock of the Watch is noted beside the samples; older recordings have none.
    func testManifestCarriesTheClock() throws {
        let old = Data(#"{"session_id":"s","sample_rate":100,"sample_count":0,"first_t":0,"last_t":0,"gaps":[],"marks":[],"chunks":[]}"#.utf8)
        XCTAssertNil(try JSONDecoder().decode(MotionManifest.self, from: old).clockOffset)
        let writer = try writer()
        try writer.append(samples(300))
        let state = RecordingState(isOpen: true, clock: ClockAnchor(unix: 1.7e9, uptime: 0))
        try TennisJSON.write(state, to: session.appendingPathComponent(RecordingState.fileName))
        XCTAssertEqual(try writer.finish().clockOffset, 1.7e9)
    }

    func testRecoverNothingAndHeaderOnly() throws {
        XCTAssertEqual(try MotionChunkWriter.recover(directory: session, sessionID: id, sampleRate: 100).sampleCount, 0)
        try FileManager.default.removeItem(at: session)
        try FileManager.default.createDirectory(at: motion, withIntermediateDirectories: true)
        try MotionFile.header(index: 0, count: 0, firstT: 0, crc32: 0).write(to: chunk(0))
        try Data([1, 2, 3]).write(to: chunk(1))
        let manifest = try MotionChunkWriter.recover(directory: session, sessionID: id, sampleRate: 100)
        XCTAssertTrue(manifest.chunks.isEmpty)
        XCTAssertFalse(FileManager.default.fileExists(atPath: chunk(0).path))
    }

    func testRecoverSetsADamagedChunkAsideAndReportsTheHole() throws {
        let writer = try writer()
        try writer.append(samples(18_000))
        _ = try writer.finish()
        try FileManager.default.removeItem(at: motion.appendingPathComponent("manifest.json"))
        var data = try Data(contentsOf: chunk(1))
        data[500] ^= 0xFF
        try data.write(to: chunk(1))
        XCTAssertThrowsError(try store.motion(session: id))

        let manifest = try MotionChunkWriter.recover(directory: session, sessionID: id, sampleRate: 100)
        XCTAssertEqual(manifest.chunks.map(\.index), [0, 1])
        XCTAssertEqual(manifest.sampleCount, 12_000)
        XCTAssertEqual(manifest.gaps.map(\.afterSeq), [5999])
        XCTAssertEqual(manifest.gaps[0].seconds, 60.01, accuracy: 1e-6)
        XCTAssertEqual(try store.motion(session: id).count, 12_000)
        XCTAssertTrue(FileManager.default.fileExists(atPath: chunk(1).appendingPathExtension("corrupt").path))
        XCTAssertFalse(FileManager.default.fileExists(atPath: chunk(2).path))
    }

    func testRecoverThrowsWhenNothingIsReadable() throws {
        let writer = try writer()
        try writer.append(samples(10))
        _ = try writer.finish()
        try Data(repeating: 9, count: 100).write(to: chunk(0))
        XCTAssertThrowsError(try MotionChunkWriter.recover(directory: session, sessionID: id, sampleRate: 100)) {
            XCTAssertEqual($0 as? MotionWriterError, .nothingReadable)
        }
    }

    func testDamagedFilesAreRejected() throws {
        let good = MotionFile.encode(samples(5), chunkIndex: 2)
        var flipped = good
        flipped[40] ^= 1
        XCTAssertThrowsError(try MotionFile.decode(flipped)) {
            guard case .checksumMismatch = $0 as? MotionFileError else { return XCTFail("\($0)") }
        }
        XCTAssertThrowsError(try MotionFile.decode(good.dropLast(64))) {
            XCTAssertEqual($0 as? MotionFileError, .countMismatch(expected: 5, found: 4))
        }
        XCTAssertThrowsError(try MotionFile.decode(Data("nope".utf8))) {
            XCTAssertEqual($0 as? MotionFileError, .notAMotionFile)
        }
        // A slice does not start at index 0.
        XCTAssertEqual(try MotionFile.decode((Data([0]) + good).dropFirst()), samples(5))
    }

    /// An `Int` has 32 bits on some Watches: such numbers must be refused before anything is computed with them.
    func testImpossibleNumbersInAHeaderAreRefused() throws {
        for (index, count) in [(0, 40_000_000), (0, Int(UInt32.max)), (Int(UInt32.max), 1)] {
            let data = MotionFile.header(index: index, count: count, firstT: 0, crc32: 1) + Data(count: 64)
            XCTAssertThrowsError(try MotionFile.decode(data), "\(index), \(count)") { XCTAssertTrue($0 is MotionFileError) }
        }
        // The number of a chunk that was still open does not matter: the samples count.
        let open = MotionFile.header(index: Int(UInt32.max), count: 0, firstT: 0, crc32: 0) + MotionFile.payload(samples(5))
        XCTAssertEqual(try MotionFile.decode(open).count, 5)
        try FileManager.default.createDirectory(at: motion, withIntermediateDirectories: true)
        try open.write(to: chunk(0))
        XCTAssertEqual(try MotionChunkWriter.recover(directory: session, sessionID: id, sampleRate: 100).chunks.map(\.index), [0])
    }

    func testFrameTimes() throws {
        let times = [10.5, 10.516, 10.533]
        let file = FrameTimes.encode(times)
        XCTAssertEqual(file.count, 40)
        XCTAssertEqual(try FrameTimes.decode(file), times)
        var open = FrameTimes.header(count: 0)
        open.append(file.dropFirst(16))
        open.append(contentsOf: [1, 2, 3])
        XCTAssertEqual(try FrameTimes.decode(open), times)
        XCTAssertThrowsError(try FrameTimes.decode(file.dropLast(8)))
    }

    // MARK: - Transfer

    func testLedgerIgnoresDuplicates() throws {
        var ledger = TransferLedger()
        let data = MotionFile.encode(samples(5), chunkIndex: 0)
        XCTAssertTrue(try ledger.receiveChunk(index: 0, data: data))
        XCTAssertFalse(try ledger.receiveChunk(index: 0, data: data))
        XCTAssertThrowsError(try ledger.receiveChunk(index: 1, data: data))
        XCTAssertThrowsError(try ledger.receiveChunk(index: 0, data: data.dropLast(1)))
        XCTAssertFalse(ledger.isComplete)
        XCTAssertEqual(ledger.sampleCount, 5)
    }

    func testManifestBeforeChunks() throws {
        let writer = try writer()
        try writer.append(samples(12_500))
        let manifest = try writer.finish()
        var ledger = TransferLedger()
        ledger.receiveManifest(manifest)
        XCTAssertEqual(ledger.missing, [0, 1, 2])
        for index in [2, 0] { XCTAssertTrue(try ledger.receiveChunk(index: index, data: Data(contentsOf: chunk(index)))) }
        XCTAssertEqual(ledger.missing, [1])
        XCTAssertThrowsError(try ledger.receiveChunk(index: 1, data: MotionFile.encode(samples(3), chunkIndex: 1)))
        XCTAssertFalse(ledger.isComplete)
        ledger = try TennisJSON.decode(TransferLedger.self, from: TennisJSON.encode(ledger))
        XCTAssertTrue(try ledger.receiveChunk(index: 1, data: Data(contentsOf: chunk(1))))
        XCTAssertTrue(ledger.isComplete)
    }

    func testManifestDropsChunksItDoesNotPromise() throws {
        var ledger = TransferLedger()
        _ = try ledger.receiveChunk(index: 0, data: MotionFile.encode(samples(3), chunkIndex: 0))
        let writer = try writer()
        try writer.append(samples(5))
        ledger.receiveManifest(try writer.finish())
        XCTAssertEqual(ledger.missing, [0])
    }

    func testOutboxNeedsAMatchingAck() throws {
        let writer = try writer()
        try writer.append(samples(12_500))
        let manifest = try writer.finish()
        let data = try Data(contentsOf: motion.appendingPathComponent("manifest.json"))
        var outbox = TransferOutbox(manifest: manifest, manifestData: data)
        XCTAssertEqual(outbox.pending(queued: []), [.chunk(0), .chunk(1), .chunk(2), .manifest])
        outbox.markDelivered(.chunk(0))
        XCTAssertEqual(outbox.pending(queued: [.chunk(1)]), [.chunk(2), .manifest])
        outbox = try TennisJSON.decode(TransferOutbox.self, from: TennisJSON.encode(outbox))
        outbox.sendAgain()
        XCTAssertEqual(outbox.pending(queued: []).count, 4)

        let good = SyncAck(sessionID: id, sampleCount: 12_500, manifestCRC32: CRC32.checksum(data))
        for change in [{ (a: inout SyncAck) in a.sampleCount -= 1 }, { $0.manifestCRC32 ^= 1 }, { $0.sessionID = "x" }] {
            var bad = good
            change(&bad)
            XCTAssertFalse(outbox.acknowledge(bad))
            XCTAssertFalse(outbox.isAcknowledged)
        }
        XCTAssertTrue(outbox.acknowledge(good))
        XCTAssertTrue(outbox.pending(queued: []).isEmpty)
        outbox.sendAgain()
        XCTAssertTrue(outbox.isAcknowledged)
    }

    func testMessagesRoundTrip() throws {
        let info = SessionInfo(sessionID: id, playerID: "p1", racketHand: .right, watchWrist: .left, watchModel: "Watch7,5")
        let messages: [LinkMessage] = [
            .start(info, byPlayer: true), .start(info, byPlayer: false), .start(info, byPlayer: true, resume: true),
            .stop(sessionID: id), .resend(sessionID: id),
            .have(HoldingQuestion([])), .have(HoldingQuestion([SyncAck(sessionID: id, sampleCount: 5, manifestCRC32: .max)])),
            .request(PhoneRequest(sessionID: id, action: .goOn)), .request(PhoneRequest(sessionID: id, action: .stop)),
            .status(WatchStatus(sessionID: "", state: .ready, sampleCount: 0, rateHz: 0, battery: 1, queued: 0, lastSession: id)),
            .status(WatchStatus(sessionID: id, state: .recording, sampleCount: 5, rateHz: 99.5, battery: 0.5, queued: 2)),
            .status(WatchStatus(sessionID: "", state: .failed, sampleCount: 0, rateHz: 0, battery: -1, queued: 0, problem: "p")),
            .status(WatchStatus(sessionID: id, state: .recording, sampleCount: 5, rateHz: 100, battery: 1, queued: 0,
                                swings: RecentSwings([1_790_000_001.5, 1_790_000_003.25], until: 1_790_000_004))),
            .status(WatchStatus(sessionID: id, state: .recording, sampleCount: 5, rateHz: 100, battery: 1, queued: 0, swings: RecentSwings([], until: 7.5))),
            .ack(SyncAck(sessionID: id, sampleCount: 5, manifestCRC32: .max)),
            .phone(PhoneState(session: info, sentAt: 1_790_000_000.25)),
            .phone(PhoneState(session: info, camera: .paused, byPlayer: true, moved: true, resume: true, sentAt: 5)),
            .phone(PhoneState(session: info, wantsRecording: false, camera: .paused, reason: "có cuộc gọi",
                              block: BlockCue(id: "b-1", number: 1, total: 26, title: "Cách mới", way: "dừng", strokes: 10, isRunning: true),
                              sentAt: 5)),
            .block(BlockPress(sessionID: id, blockID: "b-1", begin: 5.5)),
            .block(BlockPress(sessionID: id, blockID: "b-1", begin: 5.5, end: 60))
        ]
        for message in messages {
            XCTAssertEqual(LinkMessage(dictionary: message.dictionary), message)
            XCTAssertTrue(PropertyListSerialization.propertyList(message.dictionary, isValidFor: .binary))
            // What the other device sees after the system has serialised the message.
            let data = try PropertyListSerialization.data(fromPropertyList: message.dictionary, format: .binary, options: 0)
            let back = try XCTUnwrap(PropertyListSerialization.propertyList(from: data, format: nil) as? [String: Any])
            XCTAssertEqual(LinkMessage(dictionary: back), message)
        }
        XCTAssertEqual(LinkMessage(dictionary: ["type": "start", "session": info.dictionary]), .start(info, byPlayer: false))
        XCTAssertNil(LinkMessage(dictionary: ["type": "stop"]), "a Stop without a session could end the wrong one")
        XCTAssertNil(LinkMessage(dictionary: ["type": "request", "action": "stop"]))
        XCTAssertNil(LinkMessage(dictionary: ["type": "request", "session_id": id, "action": "erase"]))
        // An app from before these keys is told nothing new.
        XCTAssertNil(LinkMessage.start(info, byPlayer: true).dictionary["resume"])
        let plain = LinkMessage.phone(PhoneState(session: info)).dictionary
        for key in ["by_player", "moved", "resume"] { XCTAssertNil(plain[key], key) }
        var troubled = WatchStatus(sessionID: id, state: .recording, sampleCount: 5, rateHz: 80, battery: 0.1, queued: 0)
        XCTAssertNil(LinkMessage.status(troubled).dictionary["troubles"])
        (troubled.troubles, troubled.gaps) = ([.batteryLow, .gaps], WatchGaps(count: 2, seconds: 3.5))
        var told = LinkMessage.status(troubled).dictionary
        XCTAssertEqual(LinkMessage(dictionary: told), .status(troubled))
        told["troubles"] = ["battery_low", "from_later", "gaps"]
        XCTAssertEqual(LinkMessage(dictionary: told), .status(troubled), "a newer Watch app")
        XCTAssertEqual(LinkReply(dictionary: ["ok": false, "reason": "r"]), LinkReply(ok: false, reason: "r"))
        let gone = LinkReply(ok: false, reason: "r", code: LinkReply.gone)
        XCTAssertEqual(LinkReply(dictionary: gone.dictionary), gone)
        let metadata = TransferMetadata(kind: .chunk, sessionID: id, index: 3, crc32: .max, count: 6000, session: info)
        XCTAssertEqual(TransferMetadata(dictionary: metadata.dictionary), metadata)
        XCTAssertEqual(LinkReply(dictionary: LinkReply(ok: false, reason: "r").dictionary), LinkReply(ok: false, reason: "r"))
        var hostile = info.dictionary
        hostile["session_id"] = "../../x"
        XCTAssertNil(LinkMessage(dictionary: ["type": "start", "session": hostile]))
    }

    // MARK: - Session store

    func testStoreListsReadsAndDeletes() throws {
        let old = SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right, startedAt: "2026-01-01T10:00:00Z")
        let new = SessionInfo(playerID: "p", racketHand: .left, watchWrist: .left, startedAt: "2026-02-01T10:00:00Z")
        for info in [old, new] { try store.write(info, SessionStore.File.session, session: info.sessionID) }
        try Data("{".utf8).write(to: root.appendingPathComponent("loose-file"))
        XCTAssertEqual(try store.list(), [new, old])
        XCTAssertNil(try store.read([StrokeLabel].self, SessionStore.File.labels, session: id))
        XCTAssertEqual(try store.motion(session: id), [])
        XCTAssertThrowsError(try store.delete(session: ""))
        XCTAssertThrowsError(try store.delete(session: ".."))
        try store.delete(session: id)
        XCTAssertEqual(try store.list(), [new])
        XCTAssertNotNil(new.startedDate)
        XCTAssertEqual(try SessionStore(root: root.appendingPathComponent("none")).list(), [])
    }

    func testFilesFromBeforeTheNewFieldsStillOpen() throws {
        let block = try TennisJSON.decode(BlockRecord.self, from: Data(
            #"{"block_id":"b","start_t":1,"end_t":2,"drill":"d","arm":"old","planned_strokes":10}"#.utf8))
        XCTAssertNil(block.trialID)
        XCTAssertNil(block.plannedBlocks)
        let outcome = try TennisJSON.decode(OutcomeRecord.self, from: Data(#"{"event_id":"e","outcome":"in","updated_at":5}"#.utf8))
        XCTAssertNil(outcome.tWatch)
        XCTAssertEqual(outcome.outcome, .in)
    }

    func testJSONKeysFollowTheSpec() throws {
        func keys<T: Encodable>(_ value: T) throws -> Set<String> {
            Set(try XCTUnwrap(JSONSerialization.jsonObject(with: TennisJSON.encode(value)) as? [String: Any]).keys)
        }
        XCTAssertEqual(try keys(SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right)),
                       ["schema", "session_id", "player_id", "racket_hand", "watch_wrist", "started_at", "watch_model", "phone_model", "drill"])
        XCTAssertEqual(try keys(PositionRecord(tVideo: 1, point: nil)), ["t_video", "x", "y", "seen"])
        XCTAssertEqual(try keys(SyncRecord(a: 1, b: 0, status: .failed)),
                       ["a", "b", "status", "holdout_error_s", "anchors", "stroke_offset_s"])
        XCTAssertEqual(try keys(StrokeEvent(eventID: "e", tWatch: 1, tVideo: nil, peakDPS: 1, kind: .forehandVolley, confidence: 1)),
                       ["event_id", "t_watch", "t_video", "peak_dps", "kind", "confidence"])
        XCTAssertEqual(try keys(BlockRecord(blockID: "b", trialID: nil, startT: 0, endT: 1, drill: "d", arm: nil, plannedStrokes: 10, plannedBlocks: nil)),
                       ["block_id", "trial_id", "start_t", "end_t", "drill", "arm", "planned_strokes", "planned_blocks"])
        let text = String(decoding: try TennisJSON.encode(PositionRecord(tVideo: 1, point: nil)), as: UTF8.self)
        XCTAssertTrue(text.contains("null"))
        XCTAssertEqual(StrokeKind.backhandVolley.rawValue, "backhand_volley")
    }
}
