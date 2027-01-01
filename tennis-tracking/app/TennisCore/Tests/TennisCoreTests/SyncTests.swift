import Foundation
import XCTest
@testable import TennisCore

/// The Watch asks the iPhone what it has and sends only the rest. Whatever got lost on the way, files or acks, this repairs it.
final class SyncTests: XCTestCase {
    private var root: URL!
    private var store: SessionStore { SessionStore(root: root) }
    private let sender = FakeSender()

    override func setUp() { root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString) }
    override func tearDown() { try? FileManager.default.removeItem(at: root) }

    /// Keeps files by the rule of `TransferInbox` and answers from them.
    private actor Phone {
        var ledgers: [String: TransferLedger] = [:]
        var manifests: [String: UInt32] = [:]
        var deleted: Set<String> = []
        var isFull = false
        var isSilent = false
        var isOld = false
        var limit = Int.max
        private(set) var questions: [HoldingQuestion] = []

        func set(full: Bool = false, silent: Bool = false, old: Bool = false, limit: Int = .max) { (isFull, isSilent, isOld, self.limit) = (full, silent, old, limit) }
        func delete(_ id: String) { ledgers[id] = nil; manifests[id] = nil; deleted.insert(id) }
        func lose(_ id: String) { ledgers[id] = nil; manifests[id] = nil }

        func receive(_ file: URL, _ metadata: TransferMetadata) throws {
            let id = metadata.sessionID, data = try Data(contentsOf: file)
            guard !deleted.contains(id) else { return }
            var ledger = ledgers[id] ?? TransferLedger()
            switch metadata.kind {
            case .chunk: _ = try ledger.receiveChunk(index: metadata.index, data: data)
            case .jolts: _ = try ledger.receiveJolts(data)
            case .manifest:
                ledger.receiveManifest(try TennisJSON.decode(MotionManifest.self, from: data))
                manifests[id] = CRC32.checksum(data)
            case .log: break
            }
            ledgers[id] = ledger
        }

        func answer(_ question: HoldingQuestion) -> HoldingReply {
            questions.append(question)
            if isSilent { return .silent }
            if isOld { return HoldingReply(dictionary: ["ok": true, "reason": ""]) }
            var answer = HoldingAnswer(isFull: isFull)
            for claim in question.sessions.prefix(limit) {
                let holding = deleted.contains(claim.sessionID) ? SessionHolding(sessionID: claim.sessionID, state: .deleted(claim))
                    : (ledgers[claim.sessionID] ?? TransferLedger()).holding(for: claim, manifestCRC32: manifests[claim.sessionID])
                _ = answer.add(holding)
            }
            // As it travels.
            return HoldingReply(dictionary: answer.dictionary)
        }
    }

    private func info(_ day: Int) -> SessionInfo {
        SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right, startedAt: "2026-01-0\(day)T10:00:00Z")
    }

    @discardableResult
    private func record(_ info: SessionInfo, seconds: Double = 130) throws -> String {
        try store.write(info, SessionStore.File.session, session: info.sessionID)
        let writer = try MotionChunkWriter(directory: store.directory(info.sessionID), sessionID: info.sessionID, sampleRate: 100)
        try writer.append(still(seconds, from: 0))
        _ = try writer.finish()
        return info.sessionID
    }

    private func queue() async throws -> TransferQueue {
        let queue = TransferQueue(store: store, sender: sender)
        try await queue.refresh()
        return queue
    }

    /// Carries all files. `loses`: the system says delivered, but the iPhone could not keep it.
    private func deliver(_ queue: TransferQueue, to phone: Phone, loses: (TransferMetadata) -> Bool = { _ in false }) async throws {
        while let (file, metadata) = sender.takeFirst() {
            if !loses(metadata) { try await phone.receive(file, metadata) }
            await queue.finished(metadata, delivered: true)
        }
    }

    private func ask(_ phone: Phone) -> @Sendable (HoldingQuestion) async -> HoldingReply { { await phone.answer($0) } }
    private func states(_ queue: TransferQueue) async -> [TransferQueue.State] { await queue.items().map(\.state) }

    // MARK: Repairing

    func testALostAckIsMadeUpForByAsking() async throws {
        let id = try record(info(1)), phone = Phone(), queue = try await queue()
        await queue.pump()
        try await deliver(queue, to: phone)
        var now = await states(queue)
        XCTAssertEqual(now, [.waitingForAck])
        do { try await queue.delete(id); XCTFail("delivered is not confirmed") } catch {}
        let outcome = await queue.sync(.automatic, ask: ask(phone))
        XCTAssertEqual(outcome, .settled)
        now = await states(queue)
        XCTAssertEqual(now, [.acknowledged])
        XCTAssertEqual(sender.sentCount, 4, "nothing goes twice")
        try await queue.delete(id)
    }

    func testOnlyTheMissingPartGoesAgain() async throws {
        try record(info(1))
        let phone = Phone(), queue = try await queue()
        await queue.pump()
        try await deliver(queue, to: phone) { $0.item == .chunk(1) }
        _ = await queue.sync(.automatic, ask: ask(phone))
        XCTAssertEqual(sender.queued().map(\.item), [.chunk(1)])
        try await deliver(queue, to: phone)
        _ = await queue.sync(.automatic, ask: ask(phone))
        let now = await states(queue)
        XCTAssertEqual(now, [.acknowledged])
    }

    /// The app on the Watch never heard that files arrived, and the system still holds them.
    func testFilesTheIPhoneHasAreTakenOutOfTheLine() async throws {
        try record(info(1))
        let phone = Phone(), queue = try await queue()
        await queue.pump()
        for (file, metadata) in [try XCTUnwrap(sender.takeFirst()), try XCTUnwrap(sender.takeFirst())] {
            try await phone.receive(file, metadata)
            sender.send(file, metadata: metadata)
        }
        XCTAssertEqual(sender.queued().count, 4)
        _ = await queue.sync(.automatic, ask: ask(phone))
        XCTAssertEqual(Set(sender.queued().map(\.item)), [.chunk(2), .manifest])
    }

    func testTheButtonFreesFilesTheSystemSitsOn() async throws {
        try record(info(1))
        let phone = Phone(), queue = try await queue()
        await queue.pump()
        XCTAssertEqual(sender.sentCount, 4)
        for (reason, sent) in [(TransferQueue.Reason.automatic, 4), (.player, 8), (.stall, 12)] {
            _ = await queue.sync(reason, ask: ask(phone))
            XCTAssertEqual(sender.sentCount, sent)
            XCTAssertEqual(sender.queued().map(\.item), [.chunk(0), .chunk(1), .chunk(2), .manifest], "never twice in the line")
        }
    }

    // MARK: Confirming

    func testASessionDeletedOnTheIPhoneCountsAsReceived() async throws {
        let id = try record(info(1)), phone = Phone(), queue = try await queue()
        await queue.pump()
        await phone.delete(id)
        _ = await queue.sync(.automatic, ask: ask(phone))
        let now = await states(queue)
        XCTAssertEqual(now, [.acknowledged])
        XCTAssertTrue(sender.queued().isEmpty)
    }

    func testAnotherRecordingOnTheIPhoneConfirmsNothing() async throws {
        let id = try record(info(1)), phone = Phone(), queue = try await queue()
        await queue.pump()
        try await deliver(queue, to: phone)
        // The Watch went on with it: the iPhone is whole, but with the shorter one.
        await queue.setRecording(id)
        let writer = try MotionChunkWriter(resuming: store.directory(id), sessionID: id, sampleRate: 100)
        try writer.append(still(30, from: 200, seq: writer.nextSeq))
        _ = try writer.finish()
        await queue.setRecording(nil)
        try await queue.refresh()
        _ = await queue.sync(.automatic, ask: ask(phone))
        let now = await states(queue)
        XCTAssertEqual(now, [.sending])
        XCTAssertEqual(sender.queued().map(\.item), [.chunk(3), .manifest])
        do { try await queue.delete(id); XCTFail("the iPhone has the old one only") } catch {}
    }

    /// The app on the iPhone was removed and installed again. Automatic questions leave confirmed sessions alone.
    func testTheButtonFindsConfirmedSessionsThatAreGone() async throws {
        let id = try record(info(1)), phone = Phone(), queue = try await queue()
        await queue.pump()
        try await deliver(queue, to: phone)
        _ = await queue.sync(.automatic, ask: ask(phone))
        await phone.lose(id)
        _ = await queue.sync(.automatic, ask: ask(phone))
        let asked = await phone.questions.count
        XCTAssertEqual(asked, 1)
        _ = await queue.sync(.player, ask: ask(phone))
        let now = await states(queue)
        XCTAssertEqual(now, [.sending])
        do { try await queue.delete(id); XCTFail("only the Watch has it now") } catch {}
        try await deliver(queue, to: phone)
        _ = await queue.sync(.automatic, ask: ask(phone))
        try await queue.delete(id)
    }

    func testWhatHappensWhileTheIPhoneThinksIsNewerThanItsAnswer() async throws {
        let id = try record(info(1)), phone = Phone(), queue = try await queue()
        await queue.pump()
        let ack = SyncAck(sessionID: id, sampleCount: 13_000, manifestCRC32: CRC32.checksum(try Data(contentsOf: store.url(SessionStore.File.manifest, session: id))))
        let first = try XCTUnwrap(sender.takeFirst()).1
        _ = await queue.sync(.automatic) { question in
            let old = await phone.answer(question)
            await queue.finished(first, delivered: true)
            return old
        }
        XCTAssertEqual(sender.queued().map(\.item), [.chunk(1), .chunk(2), .manifest])
        _ = await queue.sync(.player) { question in
            let old = await phone.answer(question)
            await queue.acknowledge(ack)
            return old
        }
        let now = await states(queue)
        XCTAssertEqual(now, [.acknowledged])
    }

    // MARK: Not for ever

    func testADamagedFileDoesNotTravelForEver() async throws {
        try record(info(1))
        let phone = Phone(), queue = try await queue()
        await queue.pump()
        for _ in 0..<20 {
            try await deliver(queue, to: phone) { $0.item == .chunk(1) }
            _ = await queue.sync(.automatic, ask: ask(phone))
        }
        XCTAssertEqual(sender.sentCount, 4 + TransferQueue.maxRounds)
        _ = await queue.sync(.player, ask: ask(phone))
        XCTAssertEqual(sender.queued().map(\.item), [.chunk(1)], "the player may always try")
    }

    func testAFullIPhoneGetsNothingUntilItHasRoom() async throws {
        try record(info(1))
        let phone = Phone(), queue = try await queue()
        await phone.set(full: true)
        var outcome = await queue.sync(.automatic, ask: ask(phone))
        XCTAssertEqual(outcome, .phoneFull)
        await queue.pump()
        XCTAssertEqual(sender.sentCount, 0)
        await phone.set()
        outcome = await queue.sync(.automatic, ask: ask(phone))
        XCTAssertEqual(outcome, .settled)
        XCTAssertEqual(sender.sentCount, 4)
        try await deliver(queue, to: phone)
        await phone.set(full: true)
        outcome = await queue.sync(.player, ask: ask(phone))
        XCTAssertEqual(outcome, .settled, "it has everything")
    }

    func testASilentIPhoneChangesNothing() async throws {
        let id = try record(info(1)), phone = Phone(), queue = try await queue()
        await queue.pump()
        await phone.set(silent: true)
        let outcome = await queue.sync(.player, ask: ask(phone))
        XCTAssertEqual(outcome, .noAnswer)
        XCTAssertEqual(sender.sentCount, 4, "what is under way is not thrown away")
        try await deliver(queue, to: phone)
        // It said that it lost files, and then it was gone.
        _ = await queue.sync(.lost(id), ask: ask(phone))
        XCTAssertEqual(sender.queued().count, 4)
    }

    /// An iPhone app from before the question acks again when it gets a file it has.
    func testAnOldIPhoneApp() async throws {
        try record(info(1))
        let phone = Phone(), queue = try await queue()
        await queue.pump()
        try await deliver(queue, to: phone)
        await phone.set(old: true)
        for _ in 0..<5 { _ = await queue.sync(.automatic, ask: ask(phone)) }
        XCTAssertEqual(sender.sentCount, 4)
        _ = await queue.sync(.player, ask: ask(phone))
        XCTAssertEqual(sender.sentCount, 8)
    }

    func testAnAnswerThatDoesNotFitIsAskedForInParts() async throws {
        for day in 1...5 { try record(info(day), seconds: 10) }
        let phone = Phone(), queue = try await queue()
        await queue.pump()
        try await deliver(queue, to: phone)
        await phone.set(limit: 2)
        let outcome = await queue.sync(.automatic, ask: ask(phone))
        XCTAssertEqual(outcome, .settled)
        let asked = await phone.questions.map(\.sessions.count)
        XCTAssertEqual(asked, [5, 3, 1])
        let now = await states(queue)
        XCTAssertEqual(Set(now), [.acknowledged])
        await phone.set(limit: 0)
        let empty = await queue.sync(.player, ask: ask(phone))
        XCTAssertEqual(empty, .noAnswer, "it does not go on asking")
    }

    // MARK: Order

    func testTheNewestSessionGoesFirstEvenPastFilesInLine() async throws {
        let old = try record(info(1)), queue = try await queue()
        await queue.pump()
        sender.share = 0.5
        let new = try record(info(2))
        try await queue.refresh()
        await queue.pump()
        XCTAssertEqual(sender.queued().map(\.sessionID), [old, new, new, new, new, old, old, old], "the file under way is finished")
        XCTAssertEqual(sender.queued().filter { $0.sessionID == old }.map(\.item), [.chunk(0), .chunk(1), .chunk(2), .manifest])
        let sent = sender.sentCount
        await queue.pump()
        XCTAssertEqual(sender.sentCount, sent)
    }

    func testNothingIsReorderedWhileRecording() async throws {
        try record(info(1))
        let queue = try await queue(), new = info(2)
        await queue.pump()
        await queue.setRecording(new.sessionID)
        try store.write(new, SessionStore.File.session, session: new.sessionID)
        let writer = try MotionChunkWriter(directory: store.directory(new.sessionID), sessionID: new.sessionID, sampleRate: 100)
        try writer.append(still(61, from: 0))
        await queue.add(writer.chunks[0], of: new)
        await queue.pump()
        XCTAssertEqual(sender.sentCount, 5)
    }

    /// Files get lost on both sides, no ack ever arrives, apps are closed, the player deletes and presses at will.
    func testAnyOrderOfLossesEndsWithEverythingConfirmed() async throws {
        for seed in UInt64(1)...40 {
            var random = SplitMix64(seed: seed)
            func dice(_ sides: UInt64) -> Int { Int(random.next() % sides) }
            try? FileManager.default.removeItem(at: root)
            sender.cancel { _ in true }
            let phone = Phone(), ids = try (1...3).map { try record(info($0), seconds: Double(20 + dice(150))) }
            var queue = try await queue()
            for _ in 0..<40 {
                switch dice(8) {
                case 0...2:
                    guard let (file, metadata) = sender.takeFirst() else { continue }
                    if dice(4) > 0 { try await phone.receive(file, metadata) }
                    if dice(4) > 0 { await queue.finished(metadata, delivered: dice(5) > 0) }
                case 3: queue = try await self.queue()
                case 4: await phone.lose(ids[dice(3)])
                case 5: _ = await queue.sync(.lost(ids[dice(3)]), ask: ask(phone))
                case 6: await phone.set(full: dice(4) == 0, silent: dice(4) == 0, old: dice(4) == 0, limit: dice(3) + 1)
                default: _ = await queue.sync([.automatic, .stall, .player][dice(3)], ask: ask(phone))
                }
            }
            await phone.set()
            for _ in 0..<2 {
                _ = await queue.sync(.player, ask: ask(phone))
                try await deliver(queue, to: phone)
            }
            _ = await queue.sync(.automatic, ask: ask(phone))
            let now = await states(queue)
            XCTAssertEqual(now, [.acknowledged, .acknowledged, .acknowledged], "seed \(seed)")
            for id in ids {
                let isThere = await phone.ledgers[id]?.isComplete
                XCTAssertEqual(isThere, true, "seed \(seed)")
            }
        }
    }

    // MARK: Messages

    func testAnswersRoundTripAndFitIntoOneMessage() throws {
        let id = SessionInfo.newID(), ack = SyncAck(sessionID: id, sampleCount: 9, manifestCRC32: .max)
        var answer = HoldingAnswer(isFull: true)
        for state in [SessionHolding.State.whole(ack), .deleted(ack), .parts(chunks: [:], manifest: nil, jolts: nil), .parts(chunks: [0: 1, 300: .max], manifest: 7, jolts: .max)] {
            XCTAssertTrue(answer.add(SessionHolding(sessionID: id, state: state)))
        }
        func travel(_ message: [String: Any]) throws -> (Int, [String: Any]) {
            let data = try PropertyListSerialization.data(fromPropertyList: message, format: .binary, options: 0)
            return (data.count, try XCTUnwrap(PropertyListSerialization.propertyList(from: data, format: nil) as? [String: Any]))
        }
        XCTAssertEqual(HoldingReply(dictionary: try travel(answer.dictionary).1), .answer(answer))

        // Ten hours each, all of them in parts.
        let hours = Dictionary(uniqueKeysWithValues: (0..<600).map { ($0, UInt32.max - UInt32($0)) })
        var large = HoldingAnswer(isFull: false), added = 0
        while added < HoldingQuestion.maxSessions, large.add(SessionHolding(sessionID: SessionInfo.newID(), state: .parts(chunks: hours, manifest: .max, jolts: .max))) { added += 1 }
        XCTAssertGreaterThan(added, 5)
        XCTAssertLessThan(try travel(large.dictionary).0, 65_536)
        let question = HoldingQuestion((0..<HoldingQuestion.maxSessions).map { _ in SyncAck(sessionID: SessionInfo.newID(), sampleCount: 9_999_999, manifestCRC32: .max) })
        XCTAssertLessThan(try travel(LinkMessage.have(question).dictionary).0, 65_536)
    }

    func testOddAnswersAndQuestions() {
        XCTAssertEqual(HoldingReply(dictionary: ["ok": true]), .notUnderstood)
        XCTAssertEqual(HoldingAnswer(dictionary: ["sessions": [["session_id": "a", "state": "new word"], 5]])?.sessions, [])
        XCTAssertEqual(HoldingAnswer(dictionary: ["sessions": [["session_id": "a", "state": "parts", "chunks": Data([1])] as [String: Any]]])?.sessions, [])
        let path = LinkMessage(dictionary: ["type": "have", "sessions": [["session_id": "../x", "sample_count": 1, "manifest_crc32": 1] as [String: Any]]])
        XCTAssertEqual(path, .have(HoldingQuestion([])), "the id becomes a folder name")
    }

    func testWaitingAcks() {
        let (a, b) = (SyncAck(sessionID: "a", sampleCount: 1, manifestCRC32: 1), SyncAck(sessionID: "b", sampleCount: 1, manifestCRC32: 1))
        var waiting = WaitingAcks()
        waiting.add(a)
        waiting.add(b)
        XCTAssertEqual(waiting.unsent([a]), [b], "one on its way does not go twice")
        waiting = WaitingAcks(stored: waiting.stored)
        XCTAssertEqual(waiting.acks, [a, b])
        var longer = a
        longer.manifestCRC32 = 2
        waiting.add(longer)
        waiting.delivered(a)
        XCTAssertEqual(waiting.acks, [b, longer], "late news of the older one")
        waiting.delivered(longer)
        waiting.delivered(b)
        XCTAssertEqual(waiting.acks, [])
    }
}

/// What the sync page says.
final class TransferStatusTests: XCTestCase {
    private func item(_ id: String, _ state: TransferQueue.State, sent: Double = 0, of total: Int = 1000, largest: Int = 0) -> TransferQueue.Item {
        TransferQueue.Item(session: SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right), state: state, sentBytes: sent, totalBytes: total,
                           waitingFiles: 1, largestWaiting: largest, sampleCount: 9000, duration: 90, gapCount: 0)
    }

    func testAFileUnderWayCountsByItsBytes() async throws {
        let root = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: root) }
        let (store, sender) = (SessionStore(root: root), FakeSender())
        let info = SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right)
        try store.write(info, SessionStore.File.session, session: info.sessionID)
        let writer = try MotionChunkWriter(directory: store.directory(info.sessionID), sessionID: info.sessionID, sampleRate: 100)
        try writer.append(still(120, from: 0))
        let manifest = try writer.finish()
        let queue = TransferQueue(store: store, sender: sender)
        try await queue.refresh()
        await queue.pump()
        sender.share = 0.5
        let item = await queue.items()[0], first = manifest.chunks[0].bytes
        XCTAssertEqual(item.sentBytes, Double(first) / 2)
        XCTAssertEqual(item.totalBytes, manifest.chunks.reduce(0) { $0 + $1.bytes })
        XCTAssertEqual(item.largestWaiting, manifest.chunks.map(\.bytes).max())
    }

    func testShareNeverSaysAllBeforeTheIPhoneDoes() {
        XCTAssertEqual(item("a", .waitingForAck, sent: 1000).share, 0.99)
        XCTAssertEqual(item("a", .acknowledged, sent: 1000).share, 1)
        XCTAssertEqual(item("a", .damaged, of: 0).share, 0)
    }

    func testTimeLeftAndABarThatDoesNotJumpBack() {
        var pace = TransferPace()
        pace.take([item("b", .sending), item("a", .sending)], now: 0)
        XCTAssertNil(pace.secondsLeft)
        pace.take([item("b", .sending, sent: 500), item("a", .sending)], now: 5)
        XCTAssertNil(pace.secondsLeft, "too early to tell")
        pace.take([item("b", .sending, sent: 1000), item("a", .sending)], now: 10)
        XCTAssertEqual(pace.secondsLeft ?? 0, 10, accuracy: 0.001)
        pace.take([item("b", .acknowledged, sent: 1000), item("a", .sending, sent: 200)], now: 12)
        XCTAssertEqual(pace.share, 0.6, accuracy: 0.001)
        for second in 13...200 { pace.take([item("b", .acknowledged, sent: 1000), item("a", .sending, sent: 200 + Double(second - 12))], now: Double(second)) }
        XCTAssertEqual(pace.secondsLeft ?? 0, 612, accuracy: 15, "the speed of the last minute")
        pace.restart()
        XCTAssertNil(pace.secondsLeft)
        pace.take([item("b", .acknowledged, sent: 1000)], now: 201)
        XCTAssertEqual(pace.share, 0, "the round is over")
    }

    func testStuckOnlyAfterTryingAgainAlone() {
        var stall = TransferStall()
        XCTAssertEqual(stall.check([item("a", .sending), item("b", .sending)], now: 1000), .moving)
        XCTAssertEqual(stall.check([item("a", .sending, sent: 1), item("b", .sending)], now: 1119), .moving)
        XCTAssertEqual(stall.check([item("a", .sending, sent: 1), item("b", .sending)], now: 1230), .moving, "b waits behind a")
        XCTAssertEqual(stall.check([item("a", .sending, sent: 1), item("b", .sending)], now: 1239), .tryAgain)
        XCTAssertEqual(stall.check([item("a", .sending, sent: 1), item("b", .sending)], now: 1242), .moving)
        XCTAssertEqual(stall.check([item("a", .sending, sent: 1), item("b", .sending)], now: 1359), .stuck)
        XCTAssertEqual(stall.check([item("a", .sending, sent: 2), item("b", .sending)], now: 1400), .moving)
        XCTAssertEqual(stall.check([item("a", .waitingForAck, sent: 3), item("b", .acknowledged, sent: 3)], now: 1520), .moving)
        XCTAssertEqual(stall.check([item("a", .waitingForAck, sent: 3), item("b", .acknowledged, sent: 3)], now: 1640), .tryAgain)
        XCTAssertEqual(stall.check([item("a", .acknowledged, sent: 3), item("c", .damaged)], now: 9000), .moving, "nothing left to send")
    }

    /// Four megabytes of fast samples on a slow link, on a system that does not tell how far it is.
    func testALargeFileGetsItsTime() {
        var stall = TransferStall()
        let large = [item("a", .sending, of: 4_000_000, largest: 4_000_000)]
        XCTAssertEqual(stall.check(large, now: 0), .moving)
        XCTAssertEqual(stall.check(large, now: 319), .moving)
        XCTAssertEqual(stall.check(large, now: 320), .tryAgain)
        stall.restart(now: 321)
        XCTAssertEqual(stall.check(large, now: 640), .moving)
    }

    func testEachStatus() {
        let half = [item("b", .sending, sent: 500), item("a", .acknowledged, sent: 1000)], all = [item("a", .acknowledged, sent: 1000)]
        var pace = TransferPace()
        pace.take(half, now: 0)
        func status(_ items: [TransferQueue.Item], _ reach: PhoneReach = .connected, asking: Bool = false, _ trouble: TransferStatus.Trouble? = nil, stuck: Bool = false) -> TransferStatus? {
            TransferStatus(items, reach: reach, isAsking: asking, trouble: trouble, isStuck: stuck, pace: pace)
        }
        XCTAssertNil(status([]))
        XCTAssertNil(status([item("x", .damaged)]))
        XCTAssertEqual(status(half), .sending(sessions: 1, share: 0.5, secondsLeft: nil))
        XCTAssertEqual(status(half, .apart, .phoneFull, stuck: true), .apart(share: 0.5))
        XCTAssertEqual(status(half, .appMissing), .appMissing)
        XCTAssertEqual(status(half, .locked), .locked)
        XCTAssertEqual(status(half, .connected, .phoneFull, stuck: true), .phoneFull)
        XCTAssertEqual(status(half, .connected, .noAnswer), .noAnswer)
        XCTAssertEqual(status(half, stuck: true), .stuck)
        XCTAssertEqual(status(half, .apart, asking: true), .asking)
        XCTAssertEqual(status([item("a", .waitingForAck, sent: 1000)]), .asking)
        XCTAssertEqual(status(all, .apart), .received(sessions: 1), "nothing is missing, near or not")
        XCTAssertEqual(status(all, .apart, .noAnswer), .apart(share: nil), "the button was pressed")
        XCTAssertEqual([status(half), status(all), status(half, .apart)].map { $0?.canSync }, [false, true, true])
    }
}
