import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class CaptureTests: XCTestCase {
    private func status(_ state: WatchState, _ id: String = "", problem: String = "") -> WatchStatus {
        WatchStatus(sessionID: id, state: state, sampleCount: 0, rateHz: 0, battery: 1, queued: 0, problem: problem)
    }

    private func judge(_ status: WatchStatus?, fresh: Bool = true, _ availability: WatchLink.Availability = .reachable,
                       problem: String? = nil) -> WatchVerdict {
        .judge(status: status, isFresh: fresh, availability: availability, sessionID: "a", problem: problem)
    }

    func testTheWatchCountsAsRecordingOnlyWhenItSaysSo() {
        XCTAssertEqual(judge(status(.recording, "a")), .recording)
        XCTAssertEqual(judge(status(.recording, "b")), .separate("b"))
        XCTAssertEqual(judge(status(.recording, "a"), fresh: false, .unreachable), .lost)
        XCTAssertEqual(judge(status(.failed, problem: "Pin dưới 10%.")), .notRecording("Pin dưới 10%."))
        XCTAssertEqual(judge(nil, problem: "không mở được"), .notRecording("không mở được"))
        let silent: [WatchVerdict] = [judge(nil), judge(nil, .unreachable), judge(nil, .notPaired), judge(nil, .appMissing), judge(nil, .unsupported),
                                      judge(status(.ready)), judge(status(.ready), fresh: false), judge(status(.starting)), judge(status(.saving))]
        for verdict in silent {
            guard case .notRecording(let text) = verdict else { return XCTFail("\(verdict)") }
            XCTAssertFalse(text.isEmpty)
            XCTAssertFalse(verdict.hasRecording)
        }
    }

    func testStopReachesAWatchThatStartedFirst() {
        XCTAssertEqual(WatchVerdict.idsToStop(status: status(.recording, "b"), isFresh: true, sessionID: "a"), ["a", "b"])
        XCTAssertEqual(WatchVerdict.idsToStop(status: status(.recording, "a"), isFresh: true, sessionID: "a"), ["a"])
        XCTAssertEqual(WatchVerdict.idsToStop(status: status(.recording, "b"), isFresh: false, sessionID: "a"), ["a"], "old news")
        XCTAssertEqual(WatchVerdict.idsToStop(status: status(.ready), isFresh: true, sessionID: "a"), ["a"])
        XCTAssertEqual(WatchVerdict.idsToStop(status: nil, isFresh: false, sessionID: "a"), ["a"])
    }

    func testTheFirstClockOfASessionIsKept() async throws {
        let fixture = try SessionFixture()
        var work = try await fixture.repository.work(fixture.id)
        XCTAssertNil(work.clock)
        let clock = ClockAnchor(unix: 1_000_000, uptime: 500)
        try await fixture.repository.updateWork(fixture.id) { $0.clock = clock }
        work = try await fixture.repository.work(fixture.id)
        XCTAssertEqual(work.clock, clock)
    }

    func testHeatPausesAndNeedsTimeToCool() {
        XCTAssertEqual(CaptureSafety.evaluate(CaptureConditions(heat: .critical)), .pause(.heat))
        XCTAssertFalse(CameraPause.canResumeAfterHeat(CaptureConditions(heat: .critical), pausedFor: 600))
        XCTAssertFalse(CameraPause.canResumeAfterHeat(CaptureConditions(heat: .hot), pausedFor: 10))
        XCTAssertTrue(CameraPause.canResumeAfterHeat(CaptureConditions(heat: .hot), pausedFor: 61))
        XCTAssertTrue(CameraPause.background.closesFile)
        XCTAssertFalse(CameraPause.call.closesFile)
        XCTAssertFalse(CameraPause.heat.reason.contains("cuộc gọi"))
    }

    func testFilmGoesOnInNewFilesAndTheLongestBecomesTheMainOne() throws {
        let folder = SessionFixture.temporary()
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        func film(_ name: String, from start: Double, frames: Int) throws {
            let part = try XCTUnwrap(VideoParts.next(in: folder))
            try Data(name.utf8).write(to: VideoParts.video(part, in: folder))
            try FrameTimes.encode((0..<frames).map { start + Double($0) / 60 }).write(to: VideoParts.frames(part, in: folder))
        }
        try film("first", from: 100, frames: 600)
        try VideoParts.promoteLongest(in: folder)
        try film("second", from: 200, frames: 6000)
        try film("third", from: 400, frames: 60)
        XCTAssertEqual(VideoParts.existing(in: folder), [1, 2, 3])
        XCTAssertEqual(VideoParts.next(in: folder), 4)

        // The first file was cut off after eight seconds.
        try VideoParts.trim(1, in: folder, toSeconds: 8)
        XCTAssertEqual(VideoParts.times(1, in: folder).count, 480)

        try VideoParts.promoteLongest(in: folder)
        XCTAssertEqual(try Data(contentsOf: folder.appendingPathComponent(SessionStore.File.video)), Data("second".utf8))
        XCTAssertEqual(VideoParts.times(1, in: folder).first, 200)
        XCTAssertEqual(VideoParts.times(1, in: folder).count, 6000)
        XCTAssertEqual(VideoParts.times(2, in: folder).count, 480)
        XCTAssertEqual(VideoParts.existing(in: folder), [1, 2, 3])
        XCTAssertEqual(Set(VideoParts.extraFiles(in: folder)), ["video-2.mov", "frames-2.tfrm", "video-3.mov", "frames-3.tfrm"])
    }

    func testAnUnreadableFirstFileGivesWay() throws {
        let folder = SessionFixture.temporary()
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        for part in [1, 2] {
            try Data([UInt8(part)]).write(to: VideoParts.video(part, in: folder))
            try FrameTimes.encode((0..<100).map(Double.init)).write(to: VideoParts.frames(part, in: folder))
        }
        try VideoParts.trim(1, in: folder, toSeconds: 0)
        try VideoParts.promoteLongest(in: folder)
        XCTAssertEqual(try Data(contentsOf: VideoParts.video(1, in: folder)), Data([2]))
    }

    @MainActor
    func testBlocksOfATrialFollowPressesOnTheWatch() async throws {
        let fixture = try SessionFixture()
        try await fixture.send()
        var saved: [Trial] = []
        let blocks = TrialBlocks(repository: fixture.repository) { saved.append($0) }
        let trial = Trial.draw(name: "Đánh sâu", oldWay: "cũ", newWay: "mới", blocksPerArm: 3, strokesPerBlock: 10, seed: 1)
        blocks.choose(trial)
        let press = BlockPress(sessionID: fixture.id, blockID: trial.blockID(0), begin: 1000, end: nil)
        // The press reaches the phone two seconds late.
        XCTAssertNil(blocks.take(press, now: 502, unix: 1002))
        XCTAssertEqual(blocks.current?.startedAt, 500)
        XCTAssertEqual(blocks.cue?.isRunning, true)
        // Its end also says when it began, but the phone knows that already.
        let end = blocks.take(BlockPress(sessionID: fixture.id, blockID: trial.blockID(0), begin: 990, end: 1060), now: 561, unix: 1061)
        XCTAssertEqual(end, 560)
        let isFinished = try await blocks.finish(at: 560, session: fixture.id)
        XCTAssertTrue(isFinished)
        XCTAssertEqual(blocks.current?.index, 1)
        XCTAssertEqual(saved.last?.runs.map(\.index), [0])
        let written = try await fixture.repository.bundle(fixture.id).blocks
        XCTAssertEqual(written.map(\.startT), [500])
        // The same press again must not touch the next block.
        XCTAssertNil(blocks.take(press, now: 570, unix: 1070))
        XCTAssertNil(blocks.current?.startedAt)
        let isAgain = try await blocks.finish(at: 580, session: fixture.id)
        XCTAssertFalse(isAgain)
    }

    /// From the button of a trial to the film after the next one, with the trials read from the disk again each time.
    @MainActor
    func testTheNextBlockIsFoundAgainAfterEveryFilm() async throws {
        let fixture = try SessionFixture()
        try await fixture.send()
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        defer { try? FileManager.default.removeItem(at: folder) }
        let store = TrialStore(url: folder.appendingPathComponent("trials.json"))
        let trial = Trial.draw(name: "Đánh sâu", oldWay: "cũ", newWay: "mới", blocksPerArm: 1, strokesPerBlock: 10, seed: 1)
        _ = try await store.save(trial)

        for index in trial.order.indices {
            let trials = try await store.load()
            let blocks = TrialBlocks(repository: fixture.repository) { _ = try? await store.save($0) }
            blocks.choose(trial.id, from: trials)
            XCTAssertEqual(blocks.turn?.cue.number, index + 1)
            XCTAssertEqual(blocks.turn?.cue.way, trial.way(index))
            let isLast = index == trial.order.count - 1
            XCTAssertEqual(blocks.turn?.next, isLast ? nil : trial.armTitle(index + 1))
            blocks.begin(at: Double(index) * 100)
            _ = try await blocks.finish(at: Double(index) * 100 + 60, session: fixture.id)
            XCTAssertEqual(blocks.played(in: fixture.id)?.left, trial.order.count - index - 1)
        }
        let blocks = TrialBlocks(repository: fixture.repository) { _ in }
        blocks.choose(trial.id, from: try await store.load())
        XCTAssertNil(blocks.turn, "every block is played")
        blocks.choose("gone", from: [])
        XCTAssertNil(blocks.played(in: fixture.id))
    }

    @MainActor
    func testABlockThatIsSavedDuringStopDoesNotBringTheTrialBack() async throws {
        let fixture = try SessionFixture()
        try await fixture.send()
        var blocks: TrialBlocks!
        blocks = TrialBlocks(repository: fixture.repository) { _ in blocks.choose(nil) }
        blocks.choose(.draw(name: "Đánh sâu", oldWay: "cũ", newWay: "mới", blocksPerArm: 3, strokesPerBlock: 10, seed: 1))
        blocks.begin(at: 1)
        _ = try await blocks.finish(at: 2, session: fixture.id)
        XCTAssertNil(blocks.current)
    }
}
