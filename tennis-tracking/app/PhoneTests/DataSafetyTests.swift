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
            $0.namesStale = true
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

    /// The player names the drill while the first file of the Watch arrives.
    func testEditsOfOneSessionKeepEachOther() async throws {
        for _ in 0..<100 {
            let repository = makeRepository()
            let info = SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right)
            let id = info.sessionID
            var watch = info
            watch.watchModel = "Watch7,5"
            let fromWatch = watch
            try await repository.create(info)
            async let drill: Void = repository.updateInfo(id) { $0.drill = "crosscourt" }
            async let model: Void = repository.noteWatch(fromWatch, session: id)
            _ = try await (drill, model)
            let end = try await repository.info(id)
            XCTAssertEqual(end?.drill, "crosscourt")
            XCTAssertEqual(end?.watchModel, "Watch7,5")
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

    /// Deleted here, then gone on with on the Watch: what was added exists nowhere else, so the Watch must not hear that it is safe.
    func testASessionGoneOnWithAfterItsDeletionComesBackWhole() async throws {
        var fixture = try SessionFixture()
        let id = fixture.id, deleted = fixture.manifest
        try await fixture.send()
        try await fixture.inbox.delete(id)
        // What was deleted stays deleted, also when it is sent once more.
        try await fixture.send()
        var ids = try await fixture.repository.sessions().map(\.sessionID)
        XCTAssertEqual(ids, [])

        try fixture.goOn(strokes: [175, 180])
        let count = fixture.manifest.sampleCount, added = fixture.manifest.chunks.map(\.index).filter { !deleted.chunks.map(\.index).contains($0) }
        XCTAssertFalse(added.isEmpty)
        // The Watch sends only what the iPhone never had, minute by minute, and the manifest last.
        try await fixture.send(chunks: added, manifest: false)
        try await fixture.send(chunks: [])
        XCTAssertFalse(fixture.events.all.contains { if case .discarded(let ack) = $0 { return ack.sampleCount == count } else { return false } })
        XCTAssertFalse(fixture.events.acks.contains { $0.sampleCount == count })
        var wanted = await fixture.inbox.takeRequests()
        XCTAssertTrue(wanted.contains(id), "the Watch is asked for all of it")

        // An old Watch sends everything again, a new one asks first.
        let answer = await fixture.inbox.answer(HoldingQuestion([SyncAck(sessionID: id, sampleCount: count, manifestCRC32: 1)]))
        guard case .parts(let chunks, _, _) = answer.sessions.first?.state else { return XCTFail("\(answer.sessions)") }
        XCTAssertEqual(chunks, [:])
        try await fixture.send()
        ids = try await fixture.repository.sessions().map(\.sessionID)
        XCTAssertEqual(ids, [id])
        XCTAssertEqual(fixture.events.acks.last?.sampleCount, count)
        wanted = await fixture.inbox.takeRequests()
        XCTAssertFalse(wanted.contains(id))
    }

    /// The question of the Watch may come before its files do.
    func testAQuestionAboutALongerSessionEndsItsDeletion() async throws {
        let fixture = try SessionFixture(), id = fixture.id, count = fixture.manifest.sampleCount
        func state(_ sampleCount: Int) async -> SessionHolding.State? {
            await fixture.inbox.answer(HoldingQuestion([SyncAck(sessionID: id, sampleCount: sampleCount, manifestCRC32: 1)])).sessions.first?.state
        }
        // Nobody knows how long it was: deleted before its manifest came, or by an older version of the app. The first one to say so tells.
        try await fixture.send(chunks: [0], manifest: false)
        try await fixture.inbox.delete(id)
        for _ in 0..<2 {
            let told = await state(count)
            XCTAssertEqual(told, .deleted(SyncAck(sessionID: id, sampleCount: count, manifestCRC32: 1)))
        }
        let told = await state(count + 1)
        XCTAssertEqual(told, .parts(chunks: [:], manifest: nil, jolts: nil))
        try await fixture.send()
        XCTAssertEqual(fixture.events.acks.last?.sampleCount, count)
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
        XCTAssertEqual(try String(contentsOf: repository.videoURL(id), encoding: .utf8), "10", "the parts are only joined by the analysis")
        XCTAssertEqual(bundle.frames.count, 600)
        XCTAssertEqual(VideoParts.times(2, in: folder).count, 6000)
        XCTAssertFalse(bundle.work.recordingOpen)
        XCTAssertNotNil(bundle.work.stopReason)
    }
}
