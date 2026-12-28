import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// Ways in which a session, a trial or an answer of the player could once be lost.
final class DataSafetyTests: XCTestCase {
    private typealias Events = SessionFixture.EventLog

    private func makeInbox(_ repository: SessionRepository, _ events: Events) -> TransferInbox {
        TransferInbox(folder: SessionFixture.temporary(), repository: repository, freeBytes: { 10_000_000_000 }) { id in
            SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right)
        } onEvent: { events.add($0) }
    }

    private func makeRepository(work: URL = SessionFixture.temporary()) -> SessionRepository {
        SessionRepository(sessions: SessionFixture.temporary(), work: work)
    }

    /// As `WatchLink` does it: every file that arrives starts its own drain.
    func testFilesThatArriveTogetherEndInAnAck() async throws {
        for _ in 0..<20 {
            let (repository, events, id) = (makeRepository(), Events(), SessionInfo.newID())
            let inbox = makeInbox(repository, events)
            let watch = SessionFixture.temporary()
            let writer = try MotionChunkWriter(directory: watch, sessionID: id, sampleRate: 100)
            try writer.append((0..<30_000).map {
                MotionSample(t: 5000 + Double($0) / 100, seq: UInt32($0), acc: .zero, gyro: .zero, gravity: .zero, quat: .zero)
            })
            let manifest = try writer.finish()
            func give(_ name: String, _ kind: TransferMetadata.Kind, _ index: Int, _ crc: UInt32) throws -> Task<Void, Never> {
                let copy = SessionFixture.temporary()
                try FileManager.default.copyItem(at: watch.appendingPathComponent(name), to: copy)
                try inbox.accept(file: copy, metadata: TransferMetadata(kind: kind, sessionID: id, index: index, crc32: crc, count: 0))
                return Task { await inbox.drain() }
            }
            var drains = try manifest.chunks.map { try give(SessionStore.File.chunk($0.index), .chunk, $0.index, $0.crc32) }
            let data = try Data(contentsOf: watch.appendingPathComponent(SessionStore.File.manifest))
            drains.append(try give(SessionStore.File.manifest, .manifest, manifest.chunks.count, CRC32.checksum(data)))
            for drain in drains { await drain.value }
            XCTAssertEqual(events.acks.last?.manifestCRC32, CRC32.checksum(data))
        }
    }

    func testAnAckThatWasLostIsGivenAtTheNextLaunch() async throws {
        let fixture = try SessionFixture()
        try await fixture.send()
        // As the app was before it noted its acks, or closed before it could.
        try await fixture.repository.updateWork(fixture.id) { $0.acknowledged = nil }
        for expected in [1, 0] {
            let events = Events()
            await makeInbox(fixture.repository, events).acknowledgeWholeSessions()
            XCTAssertEqual(events.acks.count, expected, "once is enough")
        }
    }

    func testUnreadableTrialsAreNotOverwritten() async throws {
        func trial(_ name: String) -> Trial { .draw(name: name, oldWay: "o", newWay: "n", blocksPerArm: 13, strokesPerBlock: 10, change: .tactic) }
        let url = SessionFixture.temporary()
        let store = TrialStore(url: url)
        _ = try await store.save(trial("a"))
        // A word that a newer version of the app could have written.
        let text = try String(contentsOf: url, encoding: .utf8).replacingOccurrences(of: "\"tactic\"", with: "\"mental\"")
        try text.write(to: url, atomically: true, encoding: .utf8)
        let saved = try? await store.save(trial("b"))
        XCTAssertNil(saved)
        let forgotten = try? await store.forgetSession("s")
        XCTAssertNil(forgotten)
        XCTAssertEqual(try String(contentsOf: url, encoding: .utf8), text)
    }

    func testUnreadableAnswersAreNotOverwritten() async throws {
        let folder = SessionFixture.temporary()
        let repository = makeRepository(work: folder)
        try await repository.updateWork("s") {
            $0.handsCorrected = true
            $0.wearer = [.init(tVideo: 1, position: nil)]
            $0.syncFailure = .noClaps
        }
        let url = folder.appendingPathComponent("s.json")
        let text = try String(contentsOf: url, encoding: .utf8).replacingOccurrences(of: "noClaps", with: "tooWindy")
        try text.write(to: url, atomically: true, encoding: .utf8)
        do {
            try await repository.updateWork("s") { $0.droppedFrames = 1 }
            XCTFail("an unreadable file must not count as an empty one")
        } catch {}
        XCTAssertEqual(try String(contentsOf: url, encoding: .utf8), text)
    }

    /// The player names the drill while the Watch says which wrist it is on.
    func testEditsOfOneSessionKeepEachOther() async throws {
        for _ in 0..<100 {
            let repository = makeRepository()
            let info = SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right)
            let id = info.sessionID
            var watch = info
            watch.watchWrist = .left
            watch.watchModel = "Watch7,5"
            let fromWatch = watch
            try await repository.create(info)
            async let drill: Void = repository.updateInfo(id) { $0.drill = "crosscourt" }
            async let wrist: Void = repository.noteWatch(fromWatch, session: id)
            _ = try await (drill, wrist)
            let end = try await repository.info(id)
            XCTAssertEqual(end?.drill, "crosscourt")
            XCTAssertEqual(end?.watchModel, "Watch7,5")
            XCTAssertEqual(end?.watchWrist, .left)
        }
    }

    func testFilesOfADeletedSessionAreDroppedAndTheWatchStopsSending() async throws {
        let fixture = try SessionFixture()
        try await fixture.send(chunks: [0], manifest: false)
        try await fixture.inbox.delete(fixture.id)
        XCTAssertFalse(fixture.events.all.contains { if case .discarded = $0 { return true } else { return false } }, "the Watch has not said what the session holds")
        try await fixture.send()
        let sessions = try await fixture.repository.sessions()
        XCTAssertTrue(sessions.isEmpty)
        XCTAssertFalse(FileManager.default.fileExists(atPath: fixture.repository.folder(fixture.id).path))
        guard case .discarded(let ack) = fixture.events.all.last else { return XCTFail("\(fixture.events.all)") }
        XCTAssertEqual(ack.sessionID, fixture.id)
        XCTAssertEqual(ack.sampleCount, fixture.manifest.sampleCount)
        XCTAssertTrue(fixture.events.acks.isEmpty)

        // With the manifest already here, the Watch hears of it at once.
        let half = try SessionFixture()
        try await half.send(chunks: [0])
        try await half.inbox.delete(half.id)
        guard case .discarded(let early) = half.events.all.last else { return XCTFail("\(half.events.all)") }
        XCTAssertEqual(early.sampleCount, half.manifest.sampleCount)
    }

    func testAnInterruptedFilmIsRepairedAtLaunch() async throws {
        let fixture = try SessionFixture()
        try await fixture.send()
        let (repository, id) = (fixture.repository, fixture.id)
        let folder = repository.folder(id)
        // Each made-up film holds its playable length as text; the frame lists promise more.
        for (part, seconds, promised) in [(1, 10, 12), (2, 100, 130)] {
            try Data("\(seconds)".utf8).write(to: VideoParts.video(part, in: folder))
            try FrameTimes.encode((0..<promised * 60).map { Double(part) * 1000 + Double($0) / 60 }).write(to: VideoParts.frames(part, in: folder))
        }
        try await repository.updateWork(id) { $0.recordingOpen = true }
        try await repository.closeInterrupted(id) { Double(try String(contentsOf: $0, encoding: .utf8))! }

        let bundle = try await repository.bundle(id)
        XCTAssertEqual(try String(contentsOf: repository.videoURL(id), encoding: .utf8), "100", "the longest film is the one to analyse")
        XCTAssertEqual(bundle.frames.first, 2000)
        XCTAssertEqual(bundle.frames.count, 6000)
        XCTAssertEqual(VideoParts.times(2, in: folder).count, 600)
        XCTAssertFalse(bundle.work.recordingOpen)
        XCTAssertTrue(bundle.work.stopReason?.contains("2 file") == true)
    }
}
