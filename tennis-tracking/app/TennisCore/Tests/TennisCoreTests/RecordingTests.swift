import Foundation
import XCTest
@testable import TennisCore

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
        await queue.setRecording(active.sessionID)
        let rescued = try await queue.refresh()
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
        let rescued = try await queue.refresh()
        XCTAssertEqual(rescued, [])
        XCTAssertTrue(FileManager.default.fileExists(atPath: store.directory(running.sessionID).path))
        XCTAssertFalse(FileManager.default.fileExists(atPath: store.url(SessionStore.File.manifest, session: running.sessionID).path))

        await queue.setRecording(nil)
        let later = try await queue.refresh()
        XCTAssertEqual(later, [running.sessionID])
    }

    // MARK: Going on after a crash

    func testRecordingGoesOnAfterACrashWithNewChunksHigherNumbersAndAGap() async throws {
        let info = try session()
        let folder = store.directory(info.sessionID)
        let first = try MotionChunkWriter(directory: folder, sessionID: info.sessionID, sampleRate: 100)
        try first.append((0..<7000).map { MotionSample(t: 50 + Double($0) / 100, seq: UInt32($0), acc: .zero, gyro: .zero, gravity: .zero, quat: .zero) })
        first.addMark(60)
        // The app dies here: nobody calls finish().
        XCTAssertEqual(MotionChunkWriter.lastTime(directory: folder), 119.99)

        let writer = try MotionChunkWriter(resuming: folder, sessionID: info.sessionID, sampleRate: 100)
        XCTAssertEqual(writer.nextSeq, 7000)
        XCTAssertFalse(FileManager.default.fileExists(atPath: store.url(SessionStore.File.manifest, session: info.sessionID).path))
        let pipeline = RecordingPipeline(writer: writer, timeShift: 30, interval: 0.05, onProgress: { _ in }, onFailure: { XCTFail("\($0)") })
        pipeline.start()
        // The sensor clock says 110 s, but it stood still for 30 s.
        for i in 0..<100 {
            pipeline.buffer.append(t: 110 + Double(i) / 100, acc: .zero, gyro: .zero, gravity: .zero, quaternion: (0, 0, 0, 1))
        }
        pipeline.mark(at: 110.5)
        XCTAssertEqual(pipeline.buffer.receivedCount, 100)
        let manifest = try await pipeline.finish()

        XCTAssertEqual(manifest.chunks.map(\.index), [0, 1, 2])
        XCTAssertEqual(manifest.sampleCount, 7100)
        XCTAssertEqual(manifest.firstT, 50)
        XCTAssertEqual(pipeline.earlierMarks, [60])
        XCTAssertEqual(manifest.marks, [60, 140.5])
        XCTAssertEqual(manifest.gaps.map(\.afterSeq), [6999])
        XCTAssertEqual(try XCTUnwrap(manifest.gaps.first).seconds, 140 - 119.99, accuracy: 1e-9)
        XCTAssertEqual(try store.motion(session: info.sessionID).map(\.seq), Array(0..<7100))
        XCTAssertEqual(try MotionChunkWriter.recover(directory: folder, sessionID: info.sessionID, sampleRate: 100), manifest)
    }

    func testSwingsFromBeforeACrashAreCountedOnceTheFilesAreRead() async throws {
        let info = try session()
        let folder = store.directory(info.sessionID)
        func swing(at t: Double) -> [MotionSample] {
            [0, 9, 0].enumerated().map { i, speed in
                MotionSample(t: t + Double(i) / 100, seq: UInt32(t * 100) + UInt32(i), acc: .zero, gyro: Vec3(x: speed, y: 0, z: 0), gravity: .zero, quat: .zero)
            }
        }
        let first = try MotionChunkWriter(directory: folder, sessionID: info.sessionID, sampleRate: 100)
        try first.append(swing(at: 1) + swing(at: 5) + swing(at: 70))

        let writer = try MotionChunkWriter(resuming: folder, sessionID: info.sessionID, sampleRate: 100)
        let pipeline = RecordingPipeline(writer: writer, interval: 0.02, onProgress: { _ in }, onFailure: { XCTFail("\($0)") })
        pipeline.start()
        for sample in swing(at: 100) { pipeline.buffer.append(t: sample.t, acc: .zero, gyro: sample.gyro, gravity: .zero, quaternion: (0, 0, 0, 1)) }
        var progress = await pipeline.progress()
        for _ in 0..<100 where !progress.knowsAllSwings {
            try await Task.sleep(nanoseconds: 20_000_000)
            progress = await pipeline.progress()
        }
        _ = try await pipeline.finish()
        progress = await pipeline.progress()
        XCTAssertTrue(progress.knowsAllSwings)
        XCTAssertEqual(progress.swings, [1.01, 5.01, 70.01, 100.01])
        XCTAssertEqual(progress.firstT, 1)
        XCTAssertEqual(progress.lastT, 100.02)
    }

    func testClapsAreHeardWhileTheyAreMade() async throws {
        let info = try session()
        let writer = try MotionChunkWriter(directory: store.directory(info.sessionID), sessionID: info.sessionID, sampleRate: 100)
        // Longer than the test: only the listening itself may look at the samples.
        let pipeline = RecordingPipeline(writer: writer, interval: 60, onProgress: { _ in }, onFailure: { XCTFail("\($0)") })
        let heard = Box<ClapListener.Rhythm>()
        pipeline.start()
        pipeline.listenForClaps { heard.add($0) }
        try await Task.sleep(nanoseconds: 50_000_000)
        for i in 0..<250 {
            let isClap = [20, 75, 195].contains(i)
            pipeline.buffer.append(t: Double(i) / 100, acc: Vec3(x: isClap ? 4 : 0, y: 0, z: 0), gyro: .zero, gravity: .zero, quaternion: (0, 0, 0, 1))
        }
        for _ in 0..<100 where heard.values.last?.isComplete != true { try await Task.sleep(nanoseconds: 20_000_000) }
        XCTAssertEqual(heard.values.last?.claps, 3)
        pipeline.stopListening()
        let manifest = try await pipeline.finish()
        XCTAssertEqual(manifest.sampleCount, 250)
    }

    func testAStoppedSessionCanGoOnAndLeavesTheQueueMeanwhile() async throws {
        let info = try session()
        try record(info, seconds: 5)
        let sender = FakeSender()
        let queue = TransferQueue(store: store, sender: sender)
        try await queue.refresh()
        await queue.pump()
        XCTAssertEqual(sender.queued().count, 2)
        await queue.setRecording(info.sessionID)
        XCTAssertTrue(sender.queued().isEmpty)
        let writer = try MotionChunkWriter(resuming: store.directory(info.sessionID), sessionID: info.sessionID, sampleRate: 100)
        try await queue.refresh()
        let hidden = await queue.items()
        XCTAssertEqual(hidden, [])
        try writer.append([MotionSample(t: 60, seq: writer.nextSeq, acc: .zero, gyro: .zero, gravity: .zero, quat: .zero)])
        _ = try writer.finish()
        await queue.setRecording(nil)
        try await queue.refresh()
        let items = await queue.items()
        XCTAssertEqual(items.map(\.sampleCount), [501])
        XCTAssertEqual(items.map(\.gapCount), [1])
    }

    /// The first sample comes a moment after Start. That moment is no lack of samples.
    func testALateFirstSampleIsNoLackOfSamples() async throws {
        let info = try session()
        let writer = try MotionChunkWriter(directory: store.directory(info.sessionID), sessionID: info.sessionID, sampleRate: 100)
        let progress = Box<RecordingProgress>()
        let pipeline = RecordingPipeline(writer: writer, interval: 0.1, onProgress: { progress.add($0) }, onFailure: { _ in })
        pipeline.start()
        let first = ProcessInfo.processInfo.systemUptime + 0.3
        var sent = 0
        while sent < 70 {
            try await Task.sleep(nanoseconds: 5_000_000)
            while sent < 70, first + Double(sent) / 100 <= ProcessInfo.processInfo.systemUptime {
                pipeline.buffer.append(t: first + Double(sent) / 100, acc: .zero, gyro: .zero, gravity: .zero, quaternion: (0, 0, 0, 1))
                sent += 1
            }
        }
        _ = try await pipeline.finish()
        let judged = progress.values.filter { $0.sampleCount > 0 }
        XCTAssertGreaterThan(judged.count, 3)
        // A busy machine delivers late, so this is less strict than the warning itself; counted from Start it would begin below 50.
        XCTAssertTrue(judged.allSatisfy { $0.rateHz == 0 || $0.rateHz > 75 }, "\(judged.map(\.rateHz))")
        XCTAssertGreaterThan(judged.last?.rateHz ?? 0, 75)
    }

    func testOneSampleTellsNoRate() {
        var progress = RecordingProgress()
        progress.sampleCount = 1
        XCTAssertEqual(RecordingIssue.all(progress: progress, isStalled: false, camera: nil, isBatteryLow: false), [])
    }

    /// Swings are told to the iPhone as so many seconds before now. While the sensor stands still they must not seem to move on.
    func testTimeGoesOnWhileTheSensorStandsStill() async throws {
        let info = try session()
        let writer = try MotionChunkWriter(directory: store.directory(info.sessionID), sessionID: info.sessionID, sampleRate: 100)
        let pipeline = RecordingPipeline(writer: writer, timeShift: 1000, onProgress: { _ in }, onFailure: { _ in })
        let start = pipeline.now
        XCTAssertEqual(start, ProcessInfo.processInfo.systemUptime + 1000, accuracy: 0.1)
        var paused = PausedPlay()
        paused.pause(at: Date().timeIntervalSince1970 - 60)
        var seen: [Double] = []
        for _ in 0..<5 {
            try await Task.sleep(nanoseconds: 120_000_000)
            let unix = Date().timeIntervalSince1970
            let swings = RecentSwings([start - 25, start - 5], until: start).moved(by: unix - pipeline.now).times
            seen.append(swings[0])
            XCTAssertFalse(paused.add(swings, now: unix), "two swings stay two")
        }
        XCTAssertEqual(seen[0], try XCTUnwrap(seen.last), accuracy: 0.1)
    }

    /// Going on that fails leaves the session as it was. Otherwise the Watch records into it by itself at the next raise of the wrist.
    func testGoingOnThatFailsIsTakenBack() throws {
        let info = try session()
        try record(info, seconds: 2)
        let clock = ClockAnchor(unix: 1_000, uptime: 0)
        var stopped = RecordingState(isOpen: false, clock: clock)
        stopped.stoppedByPlayer = true
        func state() throws -> RecordingState? { try store.read(RecordingState.self, RecordingState.fileName, session: info.sessionID) }
        func resumes() throws -> Bool {
            try XCTUnwrap(state()).shouldResume(lastT: MotionChunkWriter.lastTime(directory: store.directory(info.sessionID)), unix: 1_060)
        }

        try store.write(stopped, RecordingState.fileName, session: info.sessionID)
        let opening = try SessionOpening(info.sessionID, clock: clock, in: store)
        XCTAssertEqual(try state(), RecordingState(isOpen: true, clock: clock))
        XCTAssertTrue(try resumes(), "a crash from here on goes on by itself")
        try opening.takeBack()
        XCTAssertEqual(try state(), stopped)
        XCTAssertFalse(try resumes())
        XCTAssertFalse(try XCTUnwrap(state()).mayGoOn(byPlayer: false))

        // One that a crash cut off is tried again.
        try store.write(RecordingState(isOpen: true, clock: clock), RecordingState.fileName, session: info.sessionID)
        try SessionOpening(info.sessionID, clock: clock, in: store).takeBack()
        XCTAssertTrue(try resumes())
    }

    func testACutRecordingGoesOnWithLittleBattery() {
        let rule = StartRule(minBattery: 0.10, minFreeBytes: 100, minFreeBytesAfterCut: 20)
        func lack(_ battery: Double?, _ free: Int64?, charging: Bool = false, cut: Bool = false) -> StartRule.Lack? {
            rule.lack(battery: battery, isCharging: charging, freeBytes: free, wasCutOff: cut)
        }
        XCTAssertNil(lack(0.10, 100))
        XCTAssertNil(lack(nil, nil), "the system does not say")
        XCTAssertEqual(lack(0.08, 500), .battery)
        XCTAssertNil(lack(0.08, 500, charging: true))
        XCTAssertNil(lack(0.08, 500, cut: true), "a running recording goes on to the last percent as well")
        XCTAssertEqual(lack(0.5, 99), .storage)
        XCTAssertNil(lack(0.01, 20, cut: true))
        XCTAssertEqual(lack(0.5, 19, cut: true), .storage)
    }

    func testClockAnchorAndResumeWindow() {
        let anchor = ClockAnchor(unix: 1_000_000, uptime: 500)
        XCTAssertEqual(anchor.shift(unix: 1_000_100, uptime: 600), 0)
        XCTAssertEqual(anchor.shift(unix: 1_000_100.2, uptime: 600), 0, "a small correction of the real-time clock")
        XCTAssertEqual(anchor.shift(unix: 1_000_100, uptime: 580), 20, "slept for 20 s")
        XCTAssertEqual(anchor.shift(unix: 1_000_100, uptime: 5), 595, "restarted")
        let open = RecordingState(isOpen: true, clock: anchor)
        XCTAssertTrue(open.shouldResume(lastT: 600, unix: 1_000_110))
        XCTAssertFalse(open.shouldResume(lastT: 600, unix: 1_000_100 + 901))
        XCTAssertFalse(open.shouldResume(lastT: nil, unix: 1_000_110))
        XCTAssertFalse(RecordingState(isOpen: false, clock: anchor).shouldResume(lastT: 600, unix: 1_000_110))
    }

    func testAStopOnTheWristHoldsUntilThePlayerAsks() throws {
        var state = RecordingState(isOpen: false, clock: ClockAnchor(unix: 10, uptime: 5))
        XCTAssertTrue(state.mayGoOn(byPlayer: false))
        state.stoppedByPlayer = true
        let back = try TennisJSON.decode(RecordingState.self, from: TennisJSON.encode(state))
        XCTAssertEqual(back, state)
        XCTAssertFalse(back.mayGoOn(byPlayer: false))
        XCTAssertTrue(back.mayGoOn(byPlayer: true))
        let old = try TennisJSON.decode(RecordingState.self, from: Data(#"{"isOpen":false,"clock":{"offset":5}}"#.utf8))
        XCTAssertTrue(old.mayGoOn(byPlayer: false))
    }

    // MARK: Watch and iPhone

    func testCameraWarnings() {
        let info = SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right)
        var state = PhoneState(session: info)
        XCTAssertNil(state.warning(sessionID: info.sessionID, silence: 10))
        XCTAssertEqual(state.warning(sessionID: info.sessionID, silence: 31), .silent)
        state.camera = .paused
        state.reason = "có cuộc gọi"
        XCTAssertEqual(state.warning(sessionID: info.sessionID, silence: 100), .paused("có cuộc gọi"))
        XCTAssertNil(state.warning(sessionID: SessionInfo.newID(), silence: 0))
        state.byPlayer = true
        XCTAssertNil(state.warning(sessionID: info.sessionID, silence: 1799), "a phone put away during a pause is suspended")
        XCTAssertEqual(state.warning(sessionID: info.sessionID, silence: 1801), .silent)
        state.wantsRecording = false
        XCTAssertNil(state.warning(sessionID: info.sessionID, silence: 100))
    }

    func testAStopFromBeforeAStartNeverCountsAgain() {
        let info = SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right)
        var phone = PhoneMemory()
        XCTAssertTrue(phone.hear(PhoneState(session: info, sentAt: 10)))
        let stop = PhoneState(session: info, wantsRecording: false, camera: .stopped, sentAt: 20)
        XCTAssertTrue(phone.hear(stop))
        phone.forgetStop(of: SessionInfo.newID())
        XCTAssertEqual(phone.state, stop)
        phone.forgetStop(of: info.sessionID)
        XCTAssertNil(phone.state)
        XCTAssertFalse(phone.hear(stop), "the system delivers the stored one after the session goes on")
        XCTAssertFalse(phone.hear(PhoneState(session: info, sentAt: 10)))
        XCTAssertTrue(phone.hear(PhoneState(session: info, sentAt: 21)))
        XCTAssertTrue(phone.hear(PhoneState(session: info, wantsRecording: false, sentAt: 30)), "a new Stop counts")
    }

    /// The live screen of the iPhone says Stop when a session ends on the wrist, and that word may come late.
    func testGoingOnOnTheWatchForgetsTheStopBeforeIt() {
        let info = SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right)
        for isHeardBefore in [true, false] {
            var phone = PhoneMemory()
            XCTAssertTrue(phone.hear(PhoneState(session: info, camera: .off, sentAt: 10)))
            let stop = PhoneState(session: info, wantsRecording: false, camera: .off, sentAt: 20)
            if isHeardBefore { XCTAssertTrue(phone.hear(stop)) }
            phone.forgetStop(of: info.sessionID)
            phone.goOn(at: 25)
            XCTAssertNotEqual(phone.state?.wantsRecording, false)
            XCTAssertFalse(phone.hear(stop))
            XCTAssertTrue(phone.hear(PhoneState(session: info, camera: .off, live: .second, sentAt: 26)), "the live screen can be opened again")
            XCTAssertTrue(phone.hear(PhoneState(session: info, wantsRecording: false, sentAt: 30)), "a new Stop counts")
        }
        // The app was killed after that and remembers only when it was.
        var restarted = PhoneMemory()
        restarted.goOn(at: 25)
        XCTAssertFalse(restarted.hear(PhoneState(session: info, wantsRecording: false, camera: .off, sentAt: 20)))
        XCTAssertTrue(restarted.hear(PhoneState(session: info, wantsRecording: false, camera: .off, sentAt: 30)))
    }

    func testWhichSessionTheWatchOffersToGoOnWith() {
        func offers(phoneModel: String? = nil, isFilmed: Bool = false, stoppedByPhone: Bool = false) -> Bool {
            LastSession(info: SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right, phoneModel: phoneModel), endedAt: 0)
                .canGoOnHere(isFilmed: isFilmed, stoppedByPhone: stoppedByPhone)
        }
        XCTAssertTrue(offers(), "also when it was watched live")
        XCTAssertFalse(offers(phoneModel: "iPhone"))
        XCTAssertFalse(offers(isFilmed: true))
        XCTAssertFalse(offers(stoppedByPhone: true))
    }

    func testOnlyTheNewestClosedSessionCanGoOn() throws {
        XCTAssertNil(LastSession(in: store))
        let clock = ClockAnchor(unix: 1_000_000, uptime: 0)
        func close(_ info: SessionInfo, isOpen: Bool = false) throws {
            try store.write(RecordingState(isOpen: isOpen, clock: clock), RecordingState.fileName, session: info.sessionID)
        }
        let old = try session()
        try record(old, seconds: 10)
        try close(old)
        // The samples run from 50 to 59.99.
        let last = try XCTUnwrap(LastSession(in: store))
        XCTAssertEqual(last.info, old)
        XCTAssertTrue(last.canGoOn(at: 1_000_059 + 1800))
        XCTAssertFalse(last.canGoOn(at: 1_000_061 + 1800))
        let new = try session("2026-01-01T11:00:00Z")
        XCTAssertNil(LastSession(in: store), "nothing says how the clock of the newest one ran")
        try close(new)
        XCTAssertNil(LastSession(in: store), "it holds no samples")
        try record(new, seconds: 1)
        XCTAssertEqual(LastSession(in: store)?.info, new)
        try close(new, isOpen: true)
        XCTAssertNil(LastSession(in: store), "still being recorded")
    }

    func testPlayingOnDuringAPauseIsToldNowAndThen() {
        var paused = PausedPlay()
        XCTAssertFalse(paused.add([1, 2, 3, 4, 5], now: 6), "the camera films")
        paused.pause(at: 100)
        XCTAssertFalse(paused.add([95, 101, 104, 109], now: 110), "strokes that were under way")
        XCTAssertFalse(paused.add([112, 114, 116], now: 117))
        // Every status repeats the ones before it, a little off after the change of clocks.
        XCTAssertFalse(paused.add([112.2, 114.2, 116.2], now: 120))
        XCTAssertFalse(paused.hasReminded)
        paused.pause(at: 119)
        XCTAssertTrue(paused.add([116.1, 121], now: 122))
        XCTAssertTrue(paused.hasReminded)
        XCTAssertFalse(paused.add([125, 128, 131, 134], now: 200), "said a moment ago")
        XCTAssertTrue(paused.add([230, 233, 236, 239], now: 242))
        XCTAssertFalse(paused.add([350, 353], now: 400), "two in a minute is not play")
        paused.resume()
        XCTAssertFalse(paused.hasReminded)
        XCTAssertFalse(paused.add([420, 423, 426, 429], now: 430))
    }

    // MARK: Lines

    func testWhichLinesHoldWhen() {
        func lines(_ from: Double, _ rms: Double = 0.1) -> CalibrationRecord {
            CalibrationRecord(validFrom: from, imageWidth: 1920, imageHeight: 1080, points: [], homography: Array(repeating: 1, count: 9), rmsM: rms)
        }
        func unknown(_ from: Double, settled: Double) -> CalibrationRecord { CalibrationRecord(unknown: "moved", from: from, settledT: settled) }

        XCTAssertNil(CalibrationSpans([]).record(at: 5))
        XCTAssertFalse(CalibrationSpans([]).hasLines)
        XCTAssertEqual(CalibrationSpans([]).validFrom(markedAt: 5), 5)

        var records = [lines(100)]
        XCTAssertEqual(CalibrationSpans(records).record(at: 0), lines(100), "before the first one it is the best there is")
        records += [unknown(200, settled: 210), unknown(300, settled: 320)]
        var spans = CalibrationSpans(records)
        XCTAssertEqual([0, 199, 200, 250, 400].map { spans.record(at: $0)?.validFrom }, [100, 100, nil, nil, nil])
        XCTAssertEqual(spans.validFrom(markedAt: 150), 150)
        XCTAssertNil(spans.validFrom(markedAt: 205), "the phone was still moving")
        XCTAssertEqual(spans.validFrom(markedAt: 250), 210)
        XCTAssertEqual(spans.validFrom(markedAt: 400), 320)
        records.append(lines(210, 0.2))
        spans = CalibrationSpans(records)
        XCTAssertEqual([205, 210, 299, 300].map { spans.record(at: $0)?.rmsM }, [nil, 0.2, 0.2, nil])

        // "The old lines still fit" is a copy from the same moment on.
        records.append(lines(300))
        XCTAssertEqual(CalibrationSpans(records).record(at: 301), lines(300))

        spans = CalibrationSpans([unknown(50, settled: 60)])
        XCTAssertNil(spans.record(at: 0))
        XCTAssertFalse(spans.hasLines)
        XCTAssertEqual(CalibrationSpans([unknown(50, settled: 50), lines(50)]).record(at: 0), lines(50))
    }

    func testAFalseAlarmIsTakenBackByCopies() {
        func lines(_ from: Double, _ rms: Double = 0.1) -> CalibrationRecord {
            CalibrationRecord(validFrom: from, imageWidth: 1920, imageHeight: 1080, points: [], homography: Array(repeating: 1, count: 9), rmsM: rms)
        }
        func unknown(_ from: Double, settled: Double) -> CalibrationRecord { CalibrationRecord(unknown: CalibrationRecord.moved, from: from, settledT: settled) }

        XCTAssertEqual(CalibrationSpans([]).restored(at: 5), [])
        XCTAssertEqual(CalibrationSpans([lines(100)]).restored(at: 200), [], "nobody doubts them")
        XCTAssertEqual(CalibrationSpans([unknown(100, settled: 110)]).restored(at: 200), [], "there were none before")
        // Two alarms, and only then the player looks.
        var records = [lines(100), unknown(200, settled: 210), unknown(300, settled: 320)]
        XCTAssertEqual(CalibrationSpans(records).restored(at: 250), [lines(200)], "what came later is another matter")
        let restored = CalibrationSpans(records).restored(at: 400)
        XCTAssertEqual(restored, [lines(200), lines(300)])
        records += restored
        XCTAssertTrue([150, 200, 205, 299, 300, 310, 400].allSatisfy { CalibrationSpans(records).record(at: $0)?.rmsM == 0.1 })
        XCTAssertEqual(CalibrationSpans(records).restored(at: 400), [])
        // An alarm right at the start of the film, and one after other lines were marked.
        XCTAssertEqual(CalibrationSpans([lines(100), unknown(100, settled: 105)]).restored(at: 200), [lines(100)])
        records = [lines(100), unknown(200, settled: 210), lines(210, 0.2), unknown(300, settled: 320)]
        XCTAssertEqual(CalibrationSpans(records).restored(at: 330), [lines(300, 0.2)])
        XCTAssertEqual(CalibrationSpans(records).restored(at: 205), [lines(200)])
    }

    func testARecordWithoutLinesSurvivesItsFile() throws {
        let record = CalibrationRecord(unknown: CalibrationRecord.reopened, from: 7, settledT: 7)
        let data = try TennisJSON.encode(record)
        XCTAssertEqual(try TennisJSON.decode(CalibrationRecord.self, from: data), record)
        let text = String(decoding: data, as: UTF8.self)
        XCTAssertTrue(text.contains("\"settled_t\"") && text.contains("\"unknown\""))
        let old = try TennisJSON.decode(CalibrationRecord.self, from: Data(
            #"{"valid_from":1,"image_width":2,"image_height":3,"points":[],"homography":[1,0,0,0,1,0,0,0,1],"rms_m":0.1}"#.utf8))
        XCTAssertTrue(old.hasLines)
    }

    func testIssuesOfARunningRecordingWorstFirst() {
        func issues(_ progress: RecordingProgress, isStalled: Bool = false, camera: PhoneState.Warning? = nil, isBatteryLow: Bool = false) -> [RecordingIssue] {
            RecordingIssue.all(progress: progress, isStalled: isStalled, camera: camera, isBatteryLow: isBatteryLow)
        }
        XCTAssertEqual(issues(RecordingProgress()), [], "no rate to judge before the first batch")
        var progress = RecordingProgress()
        progress.sampleCount = 1000
        progress.rateHz = 95
        XCTAssertEqual(issues(progress), [])
        progress.rateHz = 80
        progress.gapCount = 1
        XCTAssertEqual(issues(progress), [.slowSamples, .gaps])
        XCTAssertFalse(issues(progress).contains(where: \.isAlarm))
        progress.rateHz = 0
        let all = issues(progress, isStalled: true, camera: .silent, isBatteryLow: true)
        XCTAssertEqual(all, [.noSamples, .camera(.silent), .batteryLow, .gaps])
        XCTAssertEqual(all.filter(\.isAlarm).count, 3)
    }

    func testBlockPressIsSentUntilThePhoneShowsIt() {
        var block = BlockCue(id: "t-1", number: 1, total: 26, title: "", way: "", strokes: 10, isRunning: false)
        var press = BlockPress(sessionID: "s", blockID: "t-1", begin: 5)
        XCTAssertFalse(press.isSettled(by: block))
        block.isRunning = true
        XCTAssertTrue(press.isSettled(by: block))
        press.end = 60
        XCTAssertFalse(press.isSettled(by: block))
        block.id = "t-2"
        block.isRunning = false
        XCTAssertTrue(press.isSettled(by: block))
        XCTAssertTrue(press.isSettled(by: nil))
    }

    func testLogKeepsEveryLineAndNeverBringsBackAFolder() throws {
        let info = try session()
        let log = SessionLog()
        log.write("before any session")
        log.follow(store.directory(info.sessionID))
        log.write("one", now: Date(timeIntervalSince1970: 0))
        log.write("two " + SessionLog.describe(NSError(domain: "A", code: 1, userInfo: [NSUnderlyingErrorKey: NSError(domain: "B", code: 2)])),
                  now: Date(timeIntervalSince1970: 1))
        let text = try String(contentsOf: store.url(SessionLog.fileName, session: info.sessionID), encoding: .utf8)
        XCTAssertEqual(text, "1970-01-01T00:00:00Z one\n1970-01-01T00:00:01Z two A 1 < B 2\n")
        try store.delete(session: info.sessionID)
        log.write("late")
        XCTAssertFalse(FileManager.default.fileExists(atPath: store.directory(info.sessionID).path))
    }

    func testDiskFullIsFoundInsideOtherErrors() {
        let posix = NSError(domain: NSPOSIXErrorDomain, code: Int(ENOSPC))
        XCTAssertTrue(isDiskFull(CocoaError(.fileWriteOutOfSpace)))
        XCTAssertTrue(isDiskFull(NSError(domain: "x", code: 1, userInfo: [NSUnderlyingErrorKey: posix])))
        XCTAssertFalse(isDiskFull(CocoaError(.fileWriteNoPermission)))
    }
}
