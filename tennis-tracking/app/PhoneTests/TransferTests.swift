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
        let missing = await fixture.inbox.missing(fixture.id)
        XCTAssertEqual(missing, fixture.manifest.chunks.dropFirst().map(\.index))
        let early = await fixture.repository.hasAllMotion(fixture.id)
        XCTAssertFalse(early)

        // The ledger is rebuilt from disk after a restart; chunk 0 arrives a second time.
        await fixture.inbox.forget(fixture.id)
        try await fixture.send(manifest: false)
        let raw = try Data(contentsOf: fixture.repository.folder(fixture.id).appendingPathComponent(SessionStore.File.manifest))
        XCTAssertEqual(fixture.events.acks.last, SyncAck(sessionID: fixture.id, sampleCount: 16_000, manifestCRC32: CRC32.checksum(raw)))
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
}
