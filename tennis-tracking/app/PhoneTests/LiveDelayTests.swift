import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// The whole way of a stroke on a made-up clock: Watch, packets, model, row for the web page. The page may take a second more, and
/// 3 s after the swing the stroke has to be there (SPEC section 8).
@MainActor
final class LiveDelayTests: XCTestCase {
    /// A clock that only the test moves, and whoever sleeps by it.
    private final class Clock: @unchecked Sendable {
        private let lock = NSLock()
        private var time = 1_000_000.0
        private var sleepers: [(until: Double, wake: CheckedContinuation<Void, Never>)] = []
        var now: Double { lock.withLock { time } }

        func sleep(_ seconds: Double) async {
            await withCheckedContinuation { wake in lock.withLock { sleepers.append((time + seconds, wake)) } }
        }

        func advance(to new: Double) {
            let due = lock.withLock {
                time = new
                let due = sleepers.filter { $0.until <= new + 1e-9 }
                sleepers.removeAll { $0.until <= new + 1e-9 }
                return due
            }
            for sleeper in due { sleeper.wake.resume() }
        }
    }

    /// Every row and when it left.
    private final class Rows: @unchecked Sendable {
        private let lock = NSLock()
        private var kept: [(at: Double, row: WebLive)] = []
        private var running = 0
        private(set) var most = 0
        var failures = 0
        var all: [(at: Double, row: WebLive)] { lock.withLock { kept } }

        func take(_ row: WebLive, clock: Clock, takes seconds: Double) async throws {
            let fails = lock.withLock {
                running += 1
                most = max(most, running)
                failures -= 1
                if failures < 0 { kept.append((clock.now, row)) }
                return failures >= 0
            }
            await clock.sleep(seconds)
            lock.withLock { running -= 1 }
            if fails { throw CloudError.offline }
        }
    }

    private struct SlowNamer: LiveNaming {
        let clock: Clock
        func warmUp(_ info: SessionInfo) async {}
        func names(of strokes: [LiveStroke], in feed: LiveFeed, info: SessionInfo) async -> [Double: LiveName] {
            await clock.sleep(0.1)
            return Dictionary(uniqueKeysWithValues: strokes.map { ($0.id, LiveName(kind: .forehand, confidence: 0.9)) })
        }
        func scan(_ samples: [MotionSample], seen: Double, after done: Double, info: SessionInfo) async -> [LiveHit] { [] }
    }

    private final class SilentWatch: LiveSource {
        var availability = WatchLink.Availability.reachable
        var status: WatchStatus?
        var statusDate: Date?
        var onLive: ((LivePacket) -> Void)?
        func openWatchApp() async -> String? { nil }
        func push(_ state: PhoneState, stored: Bool) {}
        func start(_ info: SessionInfo, byPlayer: Bool) async -> LinkReply { LinkReply(ok: true) }
        func stop(_ sessionID: String) async -> LinkReply { LinkReply(ok: true) }
    }

    private struct Stage {
        let model: LiveModel
        let watch: SilentWatch
        let clock: Clock
        let rows: Rows
        let cloud: CloudCenter
    }

    /// Sees a stroke while the fastest part of the swing is in the middle of the window.
    private struct InTheMiddle: StrokeClassifying {
        let version = "test"
        func probabilities(window: [Float]) throws -> [Double]? {
            window[(5 * 90 + 57)...(5 * 90 + 63)].contains { $0 > 9 } ? [0.9, 0, 0, 0, 0, 0.1] : [0, 0, 0, 0, 0, 1]
        }
    }

    private func makeStage(send seconds: Double, every: LiveInterval = .fifth, wrist: Hand = .right, namer: (any LiveNaming)? = nil) async throws -> Stage {
        let (clock, rows) = (Clock(), Rows())
        let repository = SessionRepository(sessions: SessionFixture.temporary(), work: SessionFixture.temporary())
        let app = AppModel(repository: repository, support: SessionFixture.temporary())
        app.settings.racketHand = .right
        app.settings.watchWrist = wrist
        app.settings.liveInterval = every
        let cloud = CloudCenter(client: CloudClient(config: .fake, http: FakeServer(), store: MemoryTokens()), repository: repository,
                                copies: CopyStore(folder: SessionFixture.temporary()), ledger: SessionFixture.temporary().appendingPathComponent("cloud.json"))
        await cloud.start()
        await cloud.signedIn(try await cloud.client!.signIn(email: "a@example.com", password: "password-a"))
        await cloud.agree()
        let publisher = LivePublisher(cloud: cloud, clock: { clock.now }, wait: { await clock.sleep($0) }) { row, user in
            XCTAssertEqual(user, "user-a")
            try await rows.take(row, clock: clock, takes: seconds)
        }
        let watch = SilentWatch()
        let model = LiveModel(app: app, source: watch, namer: namer ?? SlowNamer(clock: clock), publisher: publisher, clock: { clock.now }, unix: { clock.now })
        return Stage(model: model, watch: watch, clock: clock, rows: rows, cloud: cloud)
    }

    private static func wrist(_ swings: [Double], seconds: Double) -> [MotionSample] {
        (0..<Int(seconds * 100)).map { index in
            let t = Double(index) / 100
            // As long as a real swing, and of different speeds.
            let speed = swings.enumerated().map { (18 + Double($0 * 7 % 5)) * exp(-pow((t - $1) / 0.12, 2)) }.max() ?? 0
            return MotionSample(t: t, seq: UInt32(index), acc: .zero, gyro: Vec3(x: 0, y: 0, z: Float(speed)), gravity: Vec3(x: 0, y: 0, z: -1), quat: .zero)
        }
    }

    /// Plays the swings; packets leave every 0.2 s, or `every`, and arrive `delay` later. Returns when the first sample was measured.
    private func play(_ samples: [MotionSample], on stage: Stage, every: Double = 0.2, delay: Double, dropping: Set<Int> = [], waitsForModel: Bool = false,
                      look: (Double) -> Void = { _ in }) async throws -> Double {
        await stage.model.start()
        let id = try XCTUnwrap(stage.model.session?.sessionID)
        let begin = stage.clock.now
        let size = Int(every * 100)
        var next = 0
        let seconds: Double = Double(samples.count) / 100 + 4 + 2 * every
        for tick in 0..<Int(seconds * 50) {
            let now = begin + Double(tick) / 50
            stage.clock.advance(to: now)
            await settle()
            while (next + 1) * size <= samples.count, begin + Double(next + 1) * every + delay <= now + 1e-9 {
                if !dropping.contains(next) {
                    stage.model.receive(LivePacket(sessionID: id, clockOffset: begin, samples: Array(samples[(next * size)..<((next + 1) * size)]), sentAt: now))
                }
                next += 1
                await settle()
                // A model that really works takes time that this clock does not know.
                while waitsForModel, stage.model.isNaming { await settle() }
            }
            stage.model.pour()
            look(now - begin)
        }
        return begin
    }

    /// Lets everything run that does not wait for the clock.
    private func settle() async {
        for _ in 0..<12 { await Task.yield() }
        try? await Task.sleep(nanoseconds: 100_000)
        for _ in 0..<12 { await Task.yield() }
    }

    /// When a stroke near `t` was first in a row, and when it first had its name there.
    private func delays(_ t: Double, _ stage: Stage, _ begin: Double) -> (speed: Double?, name: Double?) {
        func first(_ isIt: (WebLive.Stroke) -> Bool) -> Double? {
            stage.rows.all.first { $0.row.strokes.contains { abs($0.at - begin - t) < 0.1 && isIt($0) } }.map { $0.at - begin - t }
        }
        return (first { $0.swingDPS != nil }, first { $0.kind != nil })
    }

    func testAStrokeLeavesForTheWebWithinTwoSeconds() async throws {
        let stage = try await makeStage(send: 0.3)
        let swings = [3.0, 6.13, 8.4]
        let begin = try await play(Self.wrist(swings, seconds: 11), on: stage, delay: 0.35)
        for swing in swings {
            let (speed, name) = delays(swing, stage, begin)
            XCTAssertLessThan(try XCTUnwrap(speed), 1.1, "the speed does not wait for the name")
            XCTAssertLessThanOrEqual(try XCTUnwrap(name), 2)
        }
        XCTAssertEqual(stage.rows.most, 1, "one at a time")
        XCTAssertEqual(stage.model.state().web, .online)
        // Quiet stretches cost two rows a second.
        let quiet = stage.rows.all.map { $0.at - begin }.filter { $0 > 1 && $0 < 3 }
        XCTAssertEqual(Double(quiet.count), 4, accuracy: 1)
        let last = try XCTUnwrap(stage.rows.all.last?.row)
        XCTAssertEqual(last.count, 3)
        XCTAssertEqual(last.strokes.map(\.settled), [true, true, true])
    }

    /// Names and the web do not wait for the picture; the words on the screen come when it gets there.
    func testRarePacketsAreNamedAtOnceAndShownInStep() async throws {
        for every in LiveInterval.allCases where every != .fifth {
            let stage = try await makeStage(send: 0.1, every: every)
            let (swings, model) = ([3.0, 6.13, 8.4, 14.9, 19.97], stage.model)
            var words: [Double: Double] = [:], counts: [Int] = [], delays: [Double] = [], signals: [LiveSignal] = []
            let begin = try await play(Self.wrist(swings, seconds: 30), on: stage, every: every.seconds, delay: 0.2) { now in
                let state = model.state()
                if let latest = state.latest, words[latest.t] == nil { words[latest.t] = now }
                counts.append(state.strokes)
                if let delay = state.delay, now < 30 { delays.append(delay.seconds); XCTAssertTrue(delay.isMeasured) }
                if now > every.seconds + 0.3, now < 30 { signals.append(state.signal) }
            }
            let expected = 1.5 * every.seconds + 0.2
            for swing in swings {
                let shown = try XCTUnwrap(words.first { abs($0.key - swing) < 0.05 })
                XCTAssertEqual(shown.value - shown.key, expected, accuracy: 0.05, "\(every)")
                XCTAssertLessThanOrEqual(try XCTUnwrap(self.delays(swing, stage, begin).name), every.seconds * 2 + 0.6)
            }
            XCTAssertEqual(delays.min() ?? 0, expected, accuracy: 0.05)
            XCTAssertEqual(delays.max() ?? 0, expected, accuracy: 0.05)
            XCTAssertEqual(counts, counts.sorted())
            XCTAssertEqual(counts.last, 5)
            XCTAssertTrue(signals.allSatisfy { $0 == .good }, "\(every)")
            XCTAssertEqual(model.picture.last?.seq, 2999)
            for (before, after) in zip(stage.rows.all, stage.rows.all.dropFirst()) where !before.row.curve.dps.isEmpty {
                let from = after.row.curve.toS - Double(after.row.curve.dps.count - 1) * after.row.curve.stepS
                XCTAssertLessThanOrEqual(from, before.row.curve.toS + after.row.curve.stepS + 1e-6, "no hole on the web")
            }
        }
    }

    /// The other wrist has no peaks to hold on to: a stroke at the end of one packet is settled only with the next.
    func testRarePacketsOfTheOtherWristLoseNoStroke() async throws {
        for every in LiveInterval.allCases where every != .fifth {
            let stage = try await makeStage(send: 0.1, every: every, wrist: .left, namer: LiveNamer { _ in LiveNamer.Loaded(model: InTheMiddle()) })
            let swings = (0..<14).map { 2 + Double($0) * 1.97 }
            _ = try await play(Self.wrist(swings, seconds: 35), on: stage, every: every.seconds, delay: 0.2, waitsForModel: true)
            XCTAssertEqual(stage.model.hits.count, swings.count, "\(every)")
            for (hit, swing) in zip(stage.model.hits, swings) { XCTAssertEqual(hit.t, swing, accuracy: 0.15, "\(every)") }
            XCTAssertEqual(stage.model.state().strokes, swings.count)
        }
    }

    /// There is no speed to show first, so the model has to see the stroke in time.
    func testAStrokeOfTheOtherWristLeavesInTime() async throws {
        let stage = try await makeStage(send: 0.3, wrist: .left, namer: LiveNamer { _ in LiveNamer.Loaded(model: InTheMiddle()) })
        let swings = (0..<12).map { 2 + Double($0) * 1.63 }
        let begin = try await play(Self.wrist(swings, seconds: swings.last! + 2), on: stage, delay: 0.35, waitsForModel: true)
        for swing in swings {
            XCTAssertLessThanOrEqual(try XCTUnwrap(delays(swing, stage, begin).name), 1.5, "stroke at \(swing)")
        }
    }

    func testSwingingWithoutAPauseAndALostPacket() async throws {
        for step in [0.5, 0.7, 0.9] {
            let stage = try await makeStage(send: 0.3)
            let swings = (0..<30).map { 2 + Double($0) * step }
            let samples = Self.wrist(swings, seconds: swings.last! + 3)
            let kept = StrokeDetector.peaks(t: samples.map(\.t), dps: samples.map(\.gyroDPS)).map { samples[$0].t }
            XCTAssertGreaterThan(kept.count, 10)
            // The packet right behind a stroke in the middle.
            let hurt = kept[kept.count / 2]
            let lost = Int((hurt + 0.02) / 0.2) + 1
            let begin = try await play(samples, on: stage, delay: 0.35, dropping: [lost])
            for t in kept where abs(t - Double(lost) * 0.2) > 1 {
                XCTAssertLessThanOrEqual(try XCTUnwrap(delays(t, stage, begin).speed), 2, "step \(step), stroke at \(t)")
            }
            XCTAssertLessThanOrEqual(try XCTUnwrap(delays(hurt, stage, begin).speed), 2, "the one before the lost packet")
            for (before, after) in zip(stage.rows.all, stage.rows.all.dropFirst()) {
                let settled = before.row.strokes.filter(\.settled)
                let still = after.row.strokes.filter { stroke in settled.contains { $0.id == stroke.id } }
                XCTAssertEqual(still, Array(settled.suffix(still.count)), "a settled stroke stays as it is")
                XCTAssertGreaterThanOrEqual(after.row.strokes.count, before.row.strokes.count - 1)
            }
        }
    }

    func testANetworkThatFailsForAMomentLosesNoStroke() async throws {
        let stage = try await makeStage(send: 0.2)
        stage.rows.failures = 4
        let begin = try await play(Self.wrist([2, 3.5], seconds: 7), on: stage, delay: 0.3)
        XCTAssertNotNil(delays(2, stage, begin).name)
        XCTAssertNotNil(delays(3.5, stage, begin).name)
        XCTAssertEqual(stage.model.state().web, .online)
    }

    func testNothingLeavesOnceTheScreenIsClosed() async throws {
        let stage = try await makeStage(send: 0.1)
        await stage.model.open()
        _ = try await play(Self.wrist([2], seconds: 4), on: stage, delay: 0.3)
        let sent = stage.rows.all.count
        // The last row is on its way when the network goes.
        stage.rows.failures = 3
        let id = try XCTUnwrap(stage.model.session?.sessionID)
        stage.model.receive(LivePacket(sessionID: id, clockOffset: 0, samples: Self.wrist([], seconds: 6).suffix(20)))
        await settle()
        stage.model.close()
        for _ in 0..<200 {
            stage.clock.advance(to: stage.clock.now + 0.02)
            await settle()
        }
        XCTAssertEqual(stage.rows.all.count, sent, "it would look as if somebody still played")
    }

    func testANameThatComesAfterwardsIsNotSent() async throws {
        let stage = try await makeStage(send: 0.1)
        await stage.model.open()
        let samples = Self.wrist([2], seconds: 4)
        _ = try await play(Array(samples[..<260]), on: stage, delay: 0.3)
        let id = try XCTUnwrap(stage.model.session?.sessionID)
        stage.model.receive(LivePacket(sessionID: id, clockOffset: 0, samples: Array(samples[260..<320])))
        await settle()
        XCTAssertTrue(stage.model.isNaming)
        stage.model.close()
        for _ in 0..<100 {
            stage.clock.advance(to: stage.clock.now + 0.02)
            await settle()
        }
        XCTAssertEqual(stage.model.hits.map(\.kind), [.forehand])
        XCTAssertTrue(stage.rows.all.allSatisfy { $0.row.strokes.allSatisfy { $0.kind == nil } }, "it would look as if somebody still played")
    }

    func testTheEndIsToldAndTriedAgain() async throws {
        let stage = try await makeStage(send: 0.1)
        _ = try await play(Self.wrist([2], seconds: 4), on: stage, delay: 0.3)
        await stage.model.stop()
        stage.rows.failures = 2
        stage.watch.status = WatchStatus(sessionID: "", state: .ready, sampleCount: 0, rateHz: 100, battery: 1, queued: 0)
        stage.watch.statusDate = Date().addingTimeInterval(0.001)
        await stage.model.follow()
        stage.model.close()
        for _ in 0..<200 {
            stage.clock.advance(to: stage.clock.now + 0.02)
            await settle()
        }
        let last = try XCTUnwrap(stage.rows.all.last?.row)
        XCTAssertEqual(last.state, .over)
        XCTAssertEqual(last.count, 1)
        XCTAssertEqual(stage.rows.all.filter { $0.row.state == .over }.count, 1)
    }

    func testNothingLeavesWithoutConsent() async throws {
        let stage = try await makeStage(send: 0.1)
        await stage.cloud.setAutomatic(false)
        _ = try await play(Self.wrist([2], seconds: 4), on: stage, delay: 0.3)
        XCTAssertTrue(stage.rows.all.isEmpty)
        XCTAssertEqual(stage.model.state().web, .isOff)
        XCTAssertEqual(stage.model.hits.count, 1, "the screen shows it all the same")
    }

    func testTheRowOnTheServer() async throws {
        let server = FakeServer()
        let client = CloudClient(config: .fake, http: server, store: MemoryTokens())
        let account = try await client.signIn(email: "a@example.com", password: "password-a")
        let info = SessionInfo(sessionID: SessionInfo.newID(), playerID: "p", racketHand: .right, watchWrist: .right)
        try await client.put(live: WebLive(info: info, state: .playing, feed: LiveFeed(), count: 0, strokes: []), as: account.userID)
        try await client.put(live: WebLive(info: info, state: .over, feed: LiveFeed(), count: 0, strokes: []), as: account.userID)
        let row = try XCTUnwrap(server.rows["live user-a"])
        XCTAssertEqual(row["session_id"] as? String, info.sessionID)
        XCTAssertEqual((row["data"] as? [String: Any])?["state"] as? String, "over")
    }
}
