import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class TransferTests: XCTestCase {
    func testAckOnlyWhenEveryChunkIsStored() async throws {
        let fixture = try SessionFixture()
        XCTAssertGreaterThan(fixture.manifest.chunks.count, 1)
        try await fixture.send(chunks: [0])
        XCTAssertTrue(fixture.events.acks.isEmpty)
        let early = await fixture.repository.hasAllMotion(fixture.id)
        XCTAssertFalse(early)

        // The ledger is rebuilt from disk after a restart; chunk 0 arrives a second time.
        let events = SessionFixture.EventLog()
        let restarted = TransferInbox(folder: fixture.inbox.folder, repository: fixture.repository, freeBytes: { nil }, settings: { _ in fatalError("known") }) {
            events.add($0)
        }
        try await fixture.send(manifest: false, through: restarted)
        let raw = try Data(contentsOf: fixture.repository.folder(fixture.id).appendingPathComponent(SessionStore.File.manifest))
        XCTAssertEqual(events.acks.last, SyncAck(sessionID: fixture.id, sampleCount: 16_000, manifestCRC32: CRC32.checksum(raw)))
        let count = try await fixture.repository.motion(fixture.id).count
        XCTAssertEqual(count, 16_000)
    }

    /// The Watch goes on with a session that is here in full: its new chunk is kept, and the ack waits for the new manifest.
    func testAChunkAfterTheManifestIsKeptWithoutAnAck() async throws {
        let fixture = try SessionFixture()
        try await fixture.send()
        let acks = fixture.events.acks.count
        let index = fixture.manifest.chunks.count
        let data = MotionFile.encode([MotionSample(t: 9_999, seq: 16_000, acc: .zero, gyro: .zero, gravity: .zero, quat: .zero)], chunkIndex: index)
        let file = SessionFixture.temporary()
        try data.write(to: file)
        try fixture.inbox.accept(file: file, metadata: TransferMetadata(kind: .chunk, sessionID: fixture.id, index: index, crc32: try MotionFile.info(data).crc32, count: 1))
        await fixture.inbox.drain()
        XCTAssertEqual(fixture.events.acks.count, acks)
        XCTAssertEqual(try Data(contentsOf: fixture.repository.folder(fixture.id).appendingPathComponent(SessionStore.File.chunk(index))), data)
        let count = try await fixture.repository.motion(fixture.id).count
        XCTAssertEqual(count, 16_000)
    }

    func testDamagedFileIsReportedAndDoesNotReplaceAGoodOne() async throws {
        let fixture = try SessionFixture()
        try await fixture.send()
        let bad = SessionFixture.temporary()
        try Data(repeating: 1, count: 100).write(to: bad)
        try fixture.inbox.accept(file: bad, metadata: TransferMetadata(kind: .chunk, sessionID: fixture.id, index: 0, crc32: 1, count: 1))
        await fixture.inbox.drain()
        XCTAssertEqual(fixture.events.all.last, .damaged(sessionID: fixture.id, index: 0))
        let count = try await fixture.repository.motion(fixture.id).count
        XCTAssertEqual(count, 16_000)
    }

    func testMergeKeepsTheWatchSession() async throws {
        let fixture = try SessionFixture()
        try await fixture.send()
        let phone = SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right, phoneModel: "x")
        try await fixture.repository.create(phone)
        try await fixture.addVideo(to: phone.sessionID)
        try await fixture.repository.merge(video: phone.sessionID, intoWatch: fixture.id)
        let bundle = try await fixture.repository.bundle(fixture.id)
        XCTAssertTrue(bundle.hasVideo)
        XCTAssertEqual(bundle.calibrations.count, 1)
        XCTAssertEqual(bundle.info.phoneModel, "x")
        let sessions = try await fixture.repository.sessions()
        XCTAssertEqual(sessions.map(\.sessionID), [fixture.id])
    }

    func testALostFileIsAskedForOnceAndOnlyWithRoom() async throws {
        let fixture = try SessionFixture()
        // The file is gone before it could be kept, as on a full disk.
        let gone = TransferMetadata(kind: .chunk, sessionID: fixture.id, index: 0, crc32: 1, count: 1)
        XCTAssertThrowsError(try fixture.inbox.accept(file: SessionFixture.temporary(), metadata: gone))
        fixture.disk.freeBytes = 1_000_000
        let full = await fixture.inbox.takeRequests()
        XCTAssertFalse(full.contains(fixture.id))
        fixture.disk.freeBytes = 5_000_000_000
        let first = await fixture.inbox.takeRequests()
        XCTAssertTrue(first.contains(fixture.id))
        let second = await fixture.inbox.takeRequests()
        XCTAssertFalse(second.contains(fixture.id))

        // Damaged on the Watch itself: asking stops after a few rounds.
        var asked = 1
        for _ in 0..<10 {
            try? fixture.inbox.accept(file: SessionFixture.temporary(), metadata: gone)
            if await fixture.inbox.takeRequests().contains(fixture.id) { asked += 1 }
        }
        XCTAssertEqual(asked, 5)
    }

    /// The ack of a session can get lost on the way: the Watch asks, and the answer comes from the files.
    func testTheWatchIsToldWhatIsOnTheDisk() async throws {
        let fixture = try SessionFixture(), id = fixture.id
        try await fixture.send()
        let ack = try XCTUnwrap(fixture.events.acks.last)
        func answer(_ claim: SyncAck) async -> SessionHolding? { await fixture.inbox.answer(HoldingQuestion([claim])).sessions.first }
        var told = await answer(ack)
        XCTAssertEqual(told?.state, .whole(ack))

        // The Watch has gone on with it since.
        var longer = ack
        longer.manifestCRC32 ^= 1
        let sums = Dictionary(uniqueKeysWithValues: fixture.manifest.chunks.map { ($0.index, $0.crc32) })
        told = await answer(longer)
        XCTAssertEqual(told?.state, .parts(chunks: sums, manifest: ack.manifestCRC32, jolts: nil))

        // A file that is gone is missing, whatever the running app remembers.
        try FileManager.default.removeItem(at: fixture.repository.folder(id).appendingPathComponent(SessionStore.File.chunk(0)))
        told = await answer(ack)
        XCTAssertEqual(told?.state, .parts(chunks: sums.filter { $0.key != 0 }, manifest: ack.manifestCRC32, jolts: nil))

        try await fixture.send(chunks: [0], manifest: false)
        told = await answer(ack)
        XCTAssertEqual(told?.state, .whole(ack), "the file that comes again is kept")

        let unknown = SyncAck(sessionID: SessionInfo.newID(), sampleCount: 1, manifestCRC32: 1)
        told = await answer(unknown)
        XCTAssertEqual(told?.state, .parts(chunks: [:], manifest: nil, jolts: nil))
        XCTAssertFalse(FileManager.default.fileExists(atPath: fixture.repository.folder(unknown.sessionID).path))

        try await fixture.inbox.delete(id)
        told = await answer(longer)
        XCTAssertEqual(told?.state, .deleted(longer))
    }

    func testFilesStillInTheInboxCountAndAFullPhoneSaysSo() async throws {
        let fixture = try SessionFixture()
        let ack = SyncAck(sessionID: fixture.id, sampleCount: 1, manifestCRC32: 1)
        let data = MotionFile.encode([MotionSample(t: 1, seq: 0, acc: .zero, gyro: .zero, gravity: .zero, quat: .zero)], chunkIndex: 0)
        let file = SessionFixture.temporary(), crc32 = try MotionFile.info(data).crc32
        try data.write(to: file)
        try fixture.inbox.accept(file: file, metadata: TransferMetadata(kind: .chunk, sessionID: fixture.id, index: 0, crc32: crc32, count: 1))
        fixture.disk.freeBytes = 1_000_000
        let answer = await fixture.inbox.answer(HoldingQuestion([ack]))
        XCTAssertTrue(answer.isFull)
        XCTAssertEqual(answer.sessions.map(\.state), [.parts(chunks: [0: crc32], manifest: nil, jolts: nil)])
    }

    private func restarted(_ fixture: SessionFixture) -> TransferInbox {
        TransferInbox(folder: fixture.inbox.folder, repository: fixture.repository, freeBytes: { nil }, settings: { _ in fatalError("known") }) { _ in }
    }

    /// The app was closed between the two halves of keeping a file. The Watch counts it as delivered, so only the iPhone can ask.
    func testAFileCutOffWhileItArrivedIsAskedForAgain() async throws {
        let fixture = try SessionFixture()
        let metadata = TransferMetadata(kind: .chunk, sessionID: fixture.id, index: 0, crc32: 1, count: 1)
        let file = SessionFixture.temporary()
        try Data([1]).write(to: file)
        try fixture.inbox.accept(file: file, metadata: metadata)
        let item = try XCTUnwrap(FileManager.default.contentsOfDirectory(at: fixture.inbox.folder, includingPropertiesForKeys: nil).first)
        try FileManager.default.removeItem(at: item.appendingPathComponent("payload"))
        // Still arriving, for all this inbox knows.
        let early = await fixture.inbox.takeRequests()
        XCTAssertFalse(early.contains(fixture.id))
        let asked = await restarted(fixture).takeRequests()
        XCTAssertTrue(asked.contains(fixture.id))
        XCTAssertFalse(FileManager.default.fileExists(atPath: item.path), "it does not lie there for ever")
    }

    /// Whatever was lost on the way, and however: a manifest that promises more than is here is asked about once after a launch.
    func testMissingPartsAreAskedForAfterALaunch() async throws {
        let fixture = try SessionFixture()
        try await fixture.send(chunks: [0])
        let fresh = await restarted(fixture).takeRequests()
        XCTAssertFalse(fresh.contains(fixture.id), "the rest may still be on its way")
        let motion = fixture.repository.folder(fixture.id).appendingPathComponent("motion").path
        try FileManager.default.setAttributes([.modificationDate: Date(timeIntervalSinceNow: -3600)], ofItemAtPath: motion)
        let inbox = restarted(fixture)
        let first = await inbox.takeRequests(), second = await inbox.takeRequests()
        XCTAssertTrue(first.contains(fixture.id))
        XCTAssertFalse(second.contains(fixture.id), "once")

        try await fixture.send(manifest: false)
        try FileManager.default.setAttributes([.modificationDate: Date(timeIntervalSinceNow: -3600)], ofItemAtPath: motion)
        let whole = await restarted(fixture).takeRequests()
        XCTAssertFalse(whole.contains(fixture.id), "nothing is missing")
    }

    func testASessionBegunOnTheWatchGetsItsPlayerFromTheSettings() async throws {
        let fixture = try SessionFixture()
        fixture.settings.info = SessionInfo(playerID: "friend", racketHand: .left, watchWrist: .right)
        var watch = SessionInfo.begunOnWatch()
        (watch.sessionID, watch.startedAt, watch.watchModel) = (fixture.id, "2026-01-12T10:00:00Z", "Watch7,5")
        try await fixture.send(chunks: [0], manifest: false, session: watch)
        // The next player changes the settings while the rest arrives.
        fixture.settings.info = SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right)
        try await fixture.send(session: watch)
        let info = try await fixture.repository.info(fixture.id)
        XCTAssertEqual([info?.playerID, info?.racketHand.rawValue, info?.watchWrist.rawValue], ["friend", "left", "right"])
        XCTAssertEqual([info?.startedAt, info?.watchModel], [watch.startedAt, "Watch7,5"])
    }

    /// Started from the iPhone, or by an app that still knew the player.
    func testAPlayerTheWatchKnowsIsKept() async throws {
        let fixture = try SessionFixture()
        try await fixture.send(session: SessionInfo(sessionID: fixture.id, playerID: "q", racketHand: .left, watchWrist: .left))
        let info = try await fixture.repository.info(fixture.id)
        XCTAssertEqual([info?.playerID, info?.racketHand.rawValue, info?.watchWrist.rawValue], ["q", "left", "left"])
    }

    func testTheHandsAreTheOnesChosenOnThePhone() async throws {
        let fixture = try SessionFixture()
        try await fixture.repository.create(SessionInfo(sessionID: fixture.id, playerID: "p", racketHand: .right, watchWrist: .right,
                                                        phoneModel: "phone", drill: "crosscourt"))
        let watch = SessionInfo(sessionID: fixture.id, playerID: "p", racketHand: .right, watchWrist: .left, watchModel: "Watch7,5")
        try await fixture.send(session: watch)
        let info = try await fixture.repository.info(fixture.id)
        XCTAssertEqual(info?.watchWrist, .right)
        XCTAssertEqual(info?.watchModel, "Watch7,5")
        XCTAssertEqual(info?.drill, "crosscourt")
        XCTAssertEqual(info?.phoneModel, "phone")
    }

    func testTheLogOfTheWatchLandsInTheSessionFolder() async throws {
        let fixture = try SessionFixture()
        try await fixture.send()
        let events = fixture.events.all.count
        let log = SessionFixture.temporary()
        try Data("line".utf8).write(to: log)
        try fixture.inbox.accept(file: log, metadata: TransferMetadata(kind: .log, sessionID: fixture.id, index: 0, crc32: 0, count: 0))
        await fixture.inbox.drain()
        let stored = try Data(contentsOf: fixture.repository.folder(fixture.id).appendingPathComponent(SessionLog.watchFileName))
        XCTAssertEqual(stored, Data("line".utf8))
        XCTAssertEqual(fixture.events.all.count, events)
    }
}

/// The fast samples of the Watch come as one more file.
final class JoltTransferTests: XCTestCase {
    func testTheAckWaitsForTheFastSamplesOnlyWhenTheManifestHasThem() async throws {
        let fixture = try SessionFixture()
        try await fixture.send(manifest: false)
        // What `JoltTests` writes.
        let data = Data([0x54, 0x4a, 0x4c, 0x54, 1, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0x29, 0x40, 0, 0, 0, 0, 0, 0x80, 0x28, 0x40, 1, 0, 0, 0]) + Self.checked([0, 0, 0, 2, 0, 0xfc, 0, 1])
        let info = try XCTUnwrap(JoltFile.info(data))
        var manifest = fixture.manifest
        manifest.jolts = info
        let raw = try TennisJSON.encode(manifest)
        try await give(raw, .manifest, CRC32.checksum(raw), to: fixture)
        XCTAssertTrue(fixture.events.acks.isEmpty)
        XCTAssertEqual(fixture.events.all.last, .readable(sessionID: fixture.id), "the analysis does not wait")
        try await give(Data(data.dropLast()), .jolts, info.crc32, to: fixture)
        XCTAssertEqual(fixture.events.all.last, .damaged(sessionID: fixture.id, index: 0))
        XCTAssertTrue(fixture.events.acks.isEmpty)
        let state = try await AnalysisPipeline(repository: fixture.repository).state(fixture.id)
        if case .waitingForWatch = state { XCTFail("the session can be used with a damaged file") }
        try await give(data, .jolts, info.crc32, to: fixture)
        XCTAssertEqual(fixture.events.acks.map(\.manifestCRC32), [CRC32.checksum(raw)])
        XCTAssertEqual(try Data(contentsOf: fixture.repository.folder(fixture.id).appendingPathComponent(SessionStore.File.jolts)), data)
    }

    private static func checked(_ body: [UInt8]) -> Data {
        withUnsafeBytes(of: CRC32.checksum(Data(body)).littleEndian) { Data($0) } + Data(body)
    }

    private func give(_ data: Data, _ kind: TransferMetadata.Kind, _ crc32: UInt32, to fixture: SessionFixture) async throws {
        let file = SessionFixture.temporary()
        try data.write(to: file)
        try fixture.inbox.accept(file: file, metadata: TransferMetadata(kind: kind, sessionID: fixture.id, index: 0, crc32: crc32, count: 1))
        await fixture.inbox.drain()
    }
}
