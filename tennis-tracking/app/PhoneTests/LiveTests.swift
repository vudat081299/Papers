import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// The live screen without a Watch: what it says, and how it follows a recording from Start to the last file.
final class LiveTests: XCTestCase {
    // MARK: Words about the connection

    func testTheSignalSaysHowLongItIsGone() {
        func signal(_ heardAt: Double?, hole: (Double, Double)? = nil, now: Double) -> LiveSignal {
            LiveSignal(heardAt: heardAt, openedAt: 100, hole: hole.map { (seconds: $0.0, at: $0.1) }, every: .fifth, now: now)
        }
        XCTAssertEqual(signal(nil, now: 105), .waiting)
        XCTAssertEqual(signal(nil, now: 112), .lost(12))
        XCTAssertEqual(signal(200, now: 200.9), .good)
        XCTAssertEqual(signal(200, now: 203.4), .lost(3))
        XCTAssertEqual(signal(204, hole: (3.2, 204), now: 204.5), .recovered(3))
        XCTAssertEqual(signal(213, hole: (3.2, 204), now: 213), .good)
        XCTAssertEqual(signal(204, hole: (0.2, 204), now: 204.5), .good, "nobody sees a fifth of a second")
        XCTAssertEqual(LiveSignal.lost(3).text, "Mất sóng 3 giây")
        XCTAssertEqual(LiveState(stage: .playing, signal: .lost(12)).waiting, "Đưa iPhone lại gần Watch", "nobody is asked to hit a ball that cannot be seen")
    }

    func testRarePacketsAreNotTakenForALostSignal() {
        for every in LiveInterval.allCases {
            func signal(_ silence: Double) -> LiveSignal { LiveSignal(heardAt: 100, openedAt: 0, hole: nil, every: every, now: 100 + silence) }
            XCTAssertEqual(signal(every.seconds * 1.4), .good, "\(every)")
            let lost = max(2, 2 * every.seconds + 1)
            // One packet that did not come.
            XCTAssertEqual(signal(lost - 0.1), every == .fifth ? .good : .late)
            XCTAssertEqual(signal(lost), .lost(Int(lost)))
            XCTAssertEqual(LiveSignal(heardAt: nil, openedAt: 0, hole: nil, every: every, now: every.seconds * 1.5), .waiting)
        }
        XCTAssertEqual(LiveSignal.late.text, "Đang chờ Watch")
    }

    func testTheDelayIsMeasuredOnlyWithClocksThatFit() {
        XCTAssertEqual(LiveDelay(held: 1.2, trip: 0.2).text, "trễ 1,4 giây")
        XCTAssertEqual(LiveDelay(held: 1.5, trip: -0.3).text, "trễ khoảng 1,5 giây", "nothing arrives before it was sent")
        XCTAssertEqual(LiveDelay(held: 1.5, trip: 40).text, "trễ khoảng 1,5 giây")
        XCTAssertEqual(LiveDelay(held: 1.5, trip: nil).text, "trễ khoảng 1,5 giây")
        var state = LiveState(stage: .playing, signal: .good)
        XCTAssertEqual(state.curveCaption, "Cổ tay xoay, 6 giây gần nhất")
        state.delay = LiveDelay(held: 1.2, trip: 0.2)
        XCTAssertEqual(state.curveCaption, "Cổ tay xoay, 6 giây gần nhất, trễ 1,4 giây")
    }

    // MARK: The curve

    private static func still(_ range: Range<Int>) -> [MotionSample] {
        range.map { MotionSample(t: Double($0) / 100, seq: UInt32($0), acc: .zero, gyro: .zero, gravity: Vec3(x: 0, y: 0, z: -1), quat: .zero) }
    }

    func testTheLineIsCutWhereSamplesAreMissing() {
        let samples = Self.still(0..<500) + Self.still(700..<1000)
        let scale = LiveScale(right: 9.5, top: 300)
        let runs = scale.runs(samples)
        XCTAssertEqual(runs.map { [$0.first!.t, $0.last!.t] }, [[3.5, 4.99], [7, 9.5]])
        XCTAssertEqual(scale.across(9.5), 1)
        XCTAssertEqual(scale.across(3.5), 0, accuracy: 1e-9)
        XCTAssertEqual(scale.up(600), 0.5, "a still wrist does not fill the picture")
        XCTAssertEqual(LiveScale(right: 1, top: 2000).up(1000), 0.5)
        XCTAssertTrue(LiveScale(right: 50, top: 0).runs(samples).isEmpty)
        XCTAssertEqual(LiveScale(right: 0, top: 0).runs(samples).map(\.count), [1])
        XCTAssertTrue(scale.runs([]).isEmpty)
    }

    /// Packets arrive every 0.2 s with a delay that jumps; the picture has to move on at a steady pace and never run out of samples.
    func testThePictureRunsEvenlyWhilePacketsComeInBursts() throws {
        var head = LivePlayhead()
        XCTAssertNil(head.time(at: 0))
        var random = SplitMix64(seed: 1)
        var arrivals: [(at: Double, t: Double)] = []
        var last = 0.0
        for index in 1...150 {
            let t = Double(index) * 0.2
            last = max(last, 1000 + t + 0.05 + Double(random.next() % 100) / 1000)
            arrivals.append((last, t))
        }
        var shown: Double?
        var next = 0
        for frame in 0..<(28 * 60) {
            let now = 1000.5 + Double(frame) / 60
            while next < arrivals.count, arrivals[next].at <= now {
                head.note(newest: arrivals[next].t, at: arrivals[next].at)
                next += 1
            }
            guard let time = head.time(at: now) else { continue }
            if let shown {
                let step = (time - shown) * 60
                XCTAssertGreaterThan(step, 0.75, "frame \(frame)")
                XCTAssertLessThan(step, 1.25, "frame \(frame)")
            }
            if frame > 180 {
                XCTAssertLessThan(time, arrivals[next - 1].t, "nothing to draw at the right edge, frame \(frame)")
                XCTAssertGreaterThan(time, now - 1000 - 1, "too far behind, frame \(frame)")
            }
            shown = time
        }
    }

    func testThePictureJumpsWhenTheClockOfTheWatchDid() throws {
        var head = LivePlayhead()
        head.note(newest: 10, at: 100)
        head.note(newest: 500, at: 110)
        XCTAssertEqual(try XCTUnwrap(head.time(at: 110)), 499.7, accuracy: 0.01)
    }

    // MARK: Following a recording

    @MainActor
    private final class FakeWatch: LiveSource {
        var availability = WatchLink.Availability.reachable
        private(set) var status: WatchStatus?
        private(set) var statusDate: Date?
        var onLive: ((LivePacket) -> Void)?
        var pushed: [PhoneState] = []
        var started: [SessionInfo] = []
        var stopped: [String] = []
        var reply = LinkReply(ok: true)
        /// So many refusals come first, while it says that it is starting.
        var startsAfter = 0
        /// Before it answers a Start.
        var onStart: () -> Void = {}

        func openWatchApp() async -> String? { nil }
        func push(_ state: PhoneState, stored: Bool) { pushed.append(state) }
        func start(_ info: SessionInfo, byPlayer: Bool) async -> LinkReply {
            started.append(info)
            onStart()
            guard started.count > startsAfter else {
                say(info.sessionID, .starting)
                return LinkReply(ok: false, reason: "Watch đang bắt đầu…")
            }
            return reply
        }
        func stop(_ sessionID: String) async -> LinkReply {
            stopped.append(sessionID)
            return LinkReply(ok: true)
        }
        /// Heard a little later than everything before it.
        func say(_ id: String, _ state: WatchState, samples: Int = 0, wrist: Hand = .right, last: String? = nil) {
            status = WatchStatus(sessionID: id, state: state, sampleCount: samples, rateHz: 100, battery: 1, queued: 0, wrist: wrist, lastSession: last)
            statusDate = Date().addingTimeInterval(0.001)
        }
    }

    /// Takes the direction of the swing for its kind; a flick around x is none.
    private struct ByDirection: StrokeClassifying {
        let version = "test"
        func probabilities(window: [Float]) throws -> [Double]? {
            let z = window[(5 * 90)...].max { abs($0) < abs($1) } ?? 0
            return abs(z) < 3 ? [0, 0, 0, 0, 0, 1] : z > 0 ? [1, 0, 0, 0, 0, 0] : [0, 1, 0, 0, 0, 0]
        }
    }

    @MainActor
    private func makeModel(unix: @escaping @MainActor () -> Double = { Date().timeIntervalSince1970 }) throws -> (LiveModel, FakeWatch, AppModel) {
        let app = AppModel(repository: try SessionFixture().repository, support: SessionFixture.temporary())
        app.settings.racketHand = .right
        app.settings.watchWrist = .right
        app.settings.liveInterval = .fifth
        let watch = FakeWatch()
        return (LiveModel(app: app, source: watch, namer: LiveNamer { _ in LiveNamer.Loaded(model: ByDirection()) }, unix: unix), watch, app)
    }

    private static func wrist(_ seconds: Double, swings: [(t: Double, x: Float, z: Float)]) -> [MotionSample] {
        still(0..<Int(seconds * 100)).map { sample in
            var sample = sample
            for swing in swings {
                let share = Float(exp(-pow((sample.t - swing.t) / 0.05, 2)))
                sample.gyro.x += swing.x * share
                sample.gyro.z += swing.z * share
            }
            return sample
        }
    }

    @MainActor
    private func send(_ samples: [MotionSample], of id: String, to model: LiveModel) async {
        for start in stride(from: 0, to: samples.count, by: 20) {
            model.receive(LivePacket(sessionID: id, clockOffset: 0, samples: Array(samples[start..<min(start + 20, samples.count)]), bpm: 131))
            await model.nameNew()
        }
        // The rounds started by the packets themselves.
        for _ in 0..<50 { await Task.yield() }
        await model.nameNew()
    }

    @MainActor
    func testStartStrokesStopAndTheLastFiles() async throws {
        let (model, watch, app) = try makeModel()
        XCTAssertEqual(model.state().stage, .ready(problem: nil))
        await model.start()
        let info = try XCTUnwrap(watch.started.first)
        XCTAssertEqual(watch.pushed.last?.session, info)
        XCTAssertEqual(watch.pushed.last?.camera, .off)
        XCTAssertEqual(watch.pushed.last?.live, .fifth)
        XCTAssertEqual(model.state().stage, .playing)
        XCTAssertEqual(model.state().waiting, "Đang chờ số đo từ Watch…")

        await send(Self.wrist(9, swings: [(2, 0, 20), (4, 20, 0), (6, 0, -30)]), of: info.sessionID, to: model)
        XCTAssertEqual(model.hits.map(\.kind), [.forehand, StrokeKind.none, .backhand])
        XCTAssertEqual(model.hits.map(\.title), [StrokeKind.forehand.title, "Vung vợt", StrokeKind.backhand.title])
        let state = model.state()
        XCTAssertEqual(state.latest?.peakDPS ?? 0, 30 * 180 / .pi, accuracy: 1)
        XCTAssertEqual([state.strokes, state.bpm], [2, 131], "a swing at nothing is shown and not counted")
        XCTAssertEqual(state.kinds, [.init(kind: .forehand, count: 1), .init(kind: .backhand, count: 1)])
        XCTAssertNil(state.web, "this app has no server")
        XCTAssertEqual(state.signal, .good)
        XCTAssertFalse(state.joinedLate)

        await model.stop()
        XCTAssertEqual(watch.stopped, [info.sessionID])
        XCTAssertEqual(watch.pushed.last?.wantsRecording, false)
        XCTAssertEqual(model.state().stage, .stopping)
        watch.say(info.sessionID, .recording)
        await model.follow()
        XCTAssertEqual(model.state().stage, .stopping, "not before the Watch has said so")
        watch.say(info.sessionID, .saving)
        await model.follow()
        XCTAssertEqual(model.state().stage, .receiving(received: 0, total: nil))
        app.analysis.progress(received: 1, total: 2, for: info.sessionID)
        XCTAssertEqual(model.state().stage, .receiving(received: 1, total: 2))
        XCTAssertEqual(model.state().share, 0.5)
    }

    @MainActor
    func testARefusalIsShownAndTheWatchDoesNotStartLater() async throws {
        let (model, watch, _) = try makeModel()
        watch.reply = LinkReply(ok: false, reason: "Pin dưới 10%. Sạc thêm rồi hãy bắt đầu.")
        await model.start()
        XCTAssertEqual(model.state().stage, .ready(problem: "Pin dưới 10%. Sạc thêm rồi hãy bắt đầu."))
        XCTAssertEqual(watch.pushed.last?.wantsRecording, false)
    }

    @MainActor
    func testAWatchThatNeedsLongToStartIsNotGivenUp() async throws {
        let (model, watch, _) = try makeModel()
        watch.startsAfter = 6
        await model.start()
        XCTAssertEqual(model.state().stage, .playing)
        XCTAssertEqual(watch.pushed.last?.wantsRecording, true)
    }

    @MainActor
    func testAScreenThatIsClosedWhileTheWatchStartsAsksNoMore() async throws {
        let (model, watch, _) = try makeModel()
        watch.startsAfter = 100
        await model.open()
        let start = Task { await model.start() }
        while watch.started.isEmpty { await Task.yield() }
        model.close()
        await start.value
        XCTAssertEqual(watch.started.count, 1)
        XCTAssertEqual(watch.pushed.last?.wantsRecording, false)
        XCTAssertEqual(model.state().stage, .ready(problem: nil))
        XCTAssertNil(model.session)
    }

    /// Its yes was on the way when the screen closed.
    @MainActor
    func testAWatchThatHasJustStartedIsStoppedWhenNobodyWatches() async throws {
        let (model, watch, _) = try makeModel()
        await model.open()
        watch.onStart = { model.close() }
        await model.start()
        XCTAssertEqual(watch.pushed.last?.wantsRecording, false)
        XCTAssertEqual(watch.stopped, watch.started.map(\.sessionID))
        XCTAssertEqual(model.state().stage, .ready(problem: nil))
    }

    /// The first Start of all, on a Watch that has never said where it is worn.
    @MainActor
    func testTheWristIsTheOneTheWatchSays() async throws {
        let (model, watch, app) = try makeModel()
        app.settings.watchWrist = .left
        await model.start()
        let id = try XCTUnwrap(model.session?.sessionID)
        XCTAssertFalse(model.state().measuresSwing)
        let all = Self.wrist(9, swings: [(2, 0, 20), (6, 0, 20)])
        await send(Array(all[..<400]), of: id, to: model)
        try await Task.sleep(for: .milliseconds(5))
        watch.say(id, .recording, wrist: .right)
        await model.follow()
        XCTAssertTrue(model.state().measuresSwing)
        XCTAssertEqual(app.settings.watchWrist, .right)
        await send(Array(all[400...]), of: id, to: model)
        XCTAssertEqual(model.hits.map { ($0.t * 10).rounded() / 10 }, [2, 6])
        XCTAssertTrue(model.hits.allSatisfy { $0.peakDPS != nil && $0.kind == .forehand })
    }

    @MainActor
    func testJoinsWhatTheWatchRecordsAndLeavesItRunning() async throws {
        let (model, watch, _) = try makeModel()
        await model.open()
        let id = SessionInfo.newID()
        watch.say(id, .recording, samples: 6_000)
        await model.follow()
        var state = model.state()
        XCTAssertEqual(state.stage, .playing)
        XCTAssertTrue(state.joinedLate)
        XCTAssertEqual(state.seconds ?? 0, 60, accuracy: 1)
        XCTAssertTrue(watch.started.isEmpty)
        XCTAssertEqual(watch.pushed.last?.session.sessionID, id)
        model.receive(LivePacket(sessionID: SessionInfo.newID(), clockOffset: 0, samples: Self.still(0..<20)))
        state = model.state()
        XCTAssertEqual(state.signal, .waiting, "a packet of another session")

        model.close()
        XCTAssertNil(watch.pushed.last?.live)
        XCTAssertEqual(watch.pushed.last?.wantsRecording, true)
        XCTAssertNil(watch.onLive)
    }

    @MainActor
    func testAStopOnTheWristEndsItHere() async throws {
        let (model, watch, _) = try makeModel()
        let id = SessionInfo.newID()
        watch.say(id, .recording)
        await model.follow()
        watch.say("", .ready)
        // The status that counts is one after the last change here.
        try await Task.sleep(for: .milliseconds(5))
        watch.say("", .ready)
        await model.follow()
        XCTAssertEqual(model.state().stage, .receiving(received: 0, total: nil))
        XCTAssertEqual(watch.pushed.last?.wantsRecording, false, "a new Start on the wrist is a new session")
    }

    // MARK: Away, and a Watch whose app was killed

    @MainActor
    func testALockedPhoneAsksForNoPackets() async throws {
        let (model, watch, _) = try makeModel()
        let id = SessionInfo.newID()
        watch.say(id, .recording)
        await model.open()
        await model.follow()
        model.leave()
        XCTAssertNil(watch.pushed.last?.live)
        XCTAssertEqual(watch.pushed.last?.wantsRecording, true, "the Watch records on")
        let before = watch.pushed.count
        try await Task.sleep(for: .seconds(4))
        XCTAssertGreaterThan(watch.pushed.count, before)
        XCTAssertTrue(watch.pushed[before...].allSatisfy { $0.live == nil }, "nor when the system wakes it")
        model.comeBack()
        XCTAssertEqual(watch.pushed.last?.live, .fifth)
        XCTAssertEqual(model.state().stage, .playing)
        // It was stopped on the wrist while nobody looked.
        try await Task.sleep(for: .milliseconds(5))
        watch.say("", .ready, last: id)
        await model.follow()
        XCTAssertEqual(model.state().stage, .receiving(received: 0, total: nil))
        model.comeBack()
        model.leave()
        XCTAssertEqual(watch.pushed.last?.wantsRecording, false, "a session that is over is not asked for again")
        model.close()
    }

    @MainActor
    func testAWatchWhoseAppWasKilledIsWaitedFor() async throws {
        var now = 1_000_000.0
        let (model, watch, _) = try makeModel(unix: { now })
        let id = SessionInfo.newID()
        watch.say(id, .recording)
        await model.follow()
        try await Task.sleep(for: .milliseconds(5))
        for state in [WatchState.failed, .ready, .starting] {
            watch.say(state == .starting ? id : "", state)
            await model.follow()
            XCTAssertEqual(model.state().stage, .playing, "\(state)")
            XCTAssertEqual(model.state().signal, .stopped)
            XCTAssertFalse(model.isWorthSeeing, "the iPhone may lock itself")
        }
        XCTAssertFalse(watch.pushed.contains { !$0.wantsRecording })
        now += RecordingState.resumeWithinSeconds - 1
        watch.say("", .failed)
        await model.follow()
        XCTAssertEqual(model.state().stage, .playing)
        // Again within its time, and killed once more: the time begins anew.
        watch.say(id, .recording)
        await model.follow()
        XCTAssertNotEqual(model.state().signal, .stopped)
        XCTAssertTrue(model.isWorthSeeing)
        now += 60
        watch.say("", .failed)
        await model.follow()
        XCTAssertEqual(model.state().stage, .playing)
        now += RecordingState.resumeWithinSeconds
        await model.follow()
        XCTAssertEqual(model.state().stage, .receiving(received: 0, total: nil))
        XCTAssertEqual(watch.pushed.last?.wantsRecording, false)
    }

    @MainActor
    func testASessionThatWasStoppedEndsAtOnce() async throws {
        for (state, isNamed) in [(WatchState.saving, false), (.failed, true), (.ready, true)] {
            let (model, watch, _) = try makeModel()
            let id = SessionInfo.newID()
            watch.say(id, .recording)
            await model.follow()
            try await Task.sleep(for: .milliseconds(5))
            watch.say("", state, last: isNamed ? id : nil)
            await model.follow()
            XCTAssertEqual(model.state().stage, .receiving(received: 0, total: nil), "\(state)")
        }
    }

    @MainActor
    func testASessionThatGoesOnOnTheWristCanBeWatchedAgain() async throws {
        let (first, watch, app) = try makeModel()
        let id = SessionInfo.newID()
        watch.say(id, .recording)
        await first.follow()
        try await Task.sleep(for: .milliseconds(5))
        watch.say("", .ready, last: id)
        await first.follow()
        XCTAssertEqual(watch.pushed.map(\.wantsRecording), [true, false])
        try await Task.sleep(for: .milliseconds(5))
        watch.say(id, .recording)
        await first.follow()
        XCTAssertEqual(watch.pushed.count, 2, "the old screen does not stop it again")
        let again = LiveModel(app: app, source: watch, namer: LiveNamer { _ in LiveNamer.Loaded(model: ByDirection()) })
        await again.follow()
        XCTAssertEqual(again.state().stage, .playing)
        XCTAssertEqual([watch.pushed.last?.session.sessionID, watch.pushed.last?.wantsRecording == true ? "records" : nil], [id, "records"])
    }

    @MainActor
    func testTheOtherWristHasNamesButNoSpeed() async throws {
        let (model, watch, _) = try makeModel()
        let id = SessionInfo.newID()
        watch.say(id, .recording, wrist: .left)
        await model.follow()
        XCTAssertFalse(model.state().measuresSwing)
        XCTAssertNotNil(model.state().remark)
        await send(Self.wrist(9, swings: [(3, 0, 20)]), of: id, to: model)
        XCTAssertEqual(model.hits.count, 1)
        XCTAssertNil(model.hits.first?.peakDPS)
    }

    @MainActor
    func testAStrokeWithoutANameIsNotLost() async throws {
        let (model, watch, _) = try makeModel()
        let id = SessionInfo.newID()
        watch.say(id, .recording)
        await model.follow()
        let all = Self.wrist(5, swings: [(2, 0, 20)])
        await send(Array(all[..<220]), of: id, to: model)
        let shown = try XCTUnwrap(model.state().latest)
        XCTAssertEqual(shown.title, "Cú")
        XCTAssertFalse(shown.isSettled)
        XCTAssertEqual(shown.peakDPS ?? 0, 20 * 180 / .pi, accuracy: 1)
        // A packet behind the hit gets lost, so the model has no window.
        await send(Array(all[240...]), of: id, to: model)
        let settled = try XCTUnwrap(model.state().latest)
        XCTAssertEqual([settled.id, settled.peakDPS], [shown.id, shown.peakDPS])
        XCTAssertNil(settled.kind)
        XCTAssertTrue(settled.isSettled)
        XCTAssertEqual(model.state().strokes, 1)
        XCTAssertEqual(model.state().kinds, [.init(kind: .unknown, count: 1)])
    }

    @MainActor
    func testMissingSamplesAreCountedAsSeconds() async throws {
        let (model, watch, _) = try makeModel()
        let id = SessionInfo.newID()
        watch.say(id, .recording)
        await model.follow()
        model.receive(LivePacket(sessionID: id, clockOffset: 0, samples: Self.still(0..<20)))
        model.receive(LivePacket(sessionID: id, clockOffset: 0, samples: Self.still(320..<340)))
        XCTAssertEqual(model.state().signal, .recovered(3))
    }

    // MARK: Files that arrive while the Watch records

    @MainActor
    func testASessionStillBeingRecordedIsNotInTheList() async throws {
        let fixture = try SessionFixture()
        let app = AppModel(repository: fixture.repository, support: SessionFixture.temporary())
        func status(_ state: WatchState) -> WatchStatus {
            WatchStatus(sessionID: state == .recording ? fixture.id : "", state: state, sampleCount: 1, rateHz: 100, battery: 1, queued: 0)
        }
        app.link.take(status(.recording))
        XCTAssertEqual(app.link.recordingID, fixture.id)
        try await fixture.send(chunks: [0], manifest: false)
        XCTAssertTrue(fixture.events.acks.isEmpty)
        await app.reload()
        XCTAssertEqual(app.sessions?.count, 0)

        var ended: [String?] = []
        app.link.onRecordingChange = { ended.append($0) }
        app.link.take(status(.recording))
        app.link.take(status(.ready))
        XCTAssertEqual(ended, [fixture.id])
        await app.reload()
        XCTAssertEqual(app.sessions?.map(\.id), [fixture.id])
        await app.analysis.refresh(fixture.id)
        XCTAssertEqual(app.analysis.states[fixture.id], .waitingForWatch(received: 1, total: nil))
    }
}
