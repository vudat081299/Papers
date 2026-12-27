import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class ReviewTests: XCTestCase {
    private func info(_ day: Int, drill: String? = nil, wrist: Hand = .right) -> SessionInfo {
        SessionInfo(sessionID: "s\(day)", playerID: "p", racketHand: .right, watchWrist: wrist,
                    startedAt: "2026-01-\(day < 10 ? "0" : "")\(day)T08:00:00Z", drill: drill)
    }

    /// Forehands, half of them running; `missRunning` and `missStanding` are out of 20.
    private func rows(_ session: String, count: Int = 100, missRunning: Int = 10, missStanding: Int = 4, swing: Double = 1400) -> [ShotRow] {
        (0..<count).map { index in
            let running = index % 2 == 0
            let miss = (index / 2) % 20 < (running ? missRunning : missStanding)
            return ShotRow(eventID: "\(index)", sessionID: session, kind: .forehand, swingDPS: swing + Double(index * 37 % 41),
                           runMPS: running ? 3 : 0.5, depthM: Double(index * 13 % 17) / 10, minute: Double(index * 29 % 60), outcome: miss ? .net : .in)
        }
    }

    func testClips() {
        let clips = ClipPlanner.merged([(id: "b", time: 5), (id: "a", time: 2), (id: "c", time: 20), (id: "x", time: 99)], duration: 21)
        XCTAssertEqual(clips.map(\.eventIDs), [["a", "b"], ["c"]])
        XCTAssertEqual(clips[1].end, 21)
    }

    func testMissAnswer() {
        let clear = (1...3).map { SessionRows(info: info($0), rows: rows("s\($0)"), isUnverified: $0 == 2) }
        let answer = MissAnswer(clear)
        XCTAssertTrue(answer.isConclusive)
        XCTAssertTrue(answer.detail.contains("300 cú trong 3 buổi"))
        XCTAssertTrue(answer.detail.contains("1 buổi chưa kiểm được giờ"))
        let report = MissAnalysis.run(clear.flatMap(\.rows))
        let practice = PracticeSuggestion(report)
        XCTAssertTrue(practice!.detail.contains(Format.number(report.saved!)))

        let same = MissAnswer((1...3).map { SessionRows(info: info($0), rows: rows("s\($0)", missRunning: 6, missStanding: 6)) })
        XCTAssertEqual(same.headline, "Chưa thấy khác biệt")
        XCTAssertFalse(same.detail.contains("bình thường"))

        // A session with only running forehands cannot be used, so it must not count as unverified either.
        let onlyRunning = SessionRows(info: info(9), rows: rows("s9").filter { $0.runMPS == 3 }, isUnverified: true)
        let dropped = MissAnswer([clear[0], onlyRunning])
        XCTAssertTrue(dropped.detail.contains("Bỏ 1 buổi"))
        XCTAssertFalse(dropped.detail.contains("chưa kiểm được giờ"))
        XCTAssertEqual(dropped.headline, "Chưa rõ")
    }

    func testFatigueAnswer() {
        XCTAssertTrue(FatigueAnswer([SessionRows(info: info(1), rows: rows("s1"))]).detail.contains("đặt tên bài tập"))
        let sessions = (1...3).map { SessionRows(info: info($0, drill: " chéo sân "), rows: rows("s\($0)"), isUnverified: true) }
            + [SessionRows(info: info(4, drill: "khác"), rows: rows("s4"), isUnverified: true)]
        let answer = FatigueAnswer(sessions)
        XCTAssertTrue(answer.detail.contains("trong 3 buổi tập “chéo sân”"))
        XCTAssertTrue(answer.detail.contains("3 buổi chưa kiểm được giờ"))
        let unsure = sessions.prefix(3).map { session -> SessionRows in
            var copy = session
            for index in copy.rows.indices where index % 5 == 0 { copy.rows[index].outcome = .unsure }
            return copy
        }
        XCTAssertTrue(FatigueAnswer(Array(unsure)).detail.contains("Không rõ"))
    }

    func testComparison() {
        let before = (1...6).map { SessionRows(info: info($0), rows: rows("s\($0)", swing: 1400 + Double($0))) }
        let now = SessionRows(info: info(20), rows: rows("s20", missRunning: 20, missStanding: 18, swing: 2400))
        let made = SessionComparison.make(current: "s20", sessions: before + [now])
        XCTAssertEqual(made.map(\.metric), [.inRate, .forehandSwing, .backhandSwing])
        XCTAssertEqual(made.map(\.verdict), [.low, .high, .notEnough])
        XCTAssertTrue(made[0].sentence.contains(Format.percent(made[0].usual!.upperBound)))
        XCTAssertNil(made[2].current)

        let few = SessionComparison.make(current: "s20", sessions: Array(before.prefix(4)) + [now])
        XCTAssertNil(few[0].usual)
        XCTAssertTrue(few[0].sentence.contains("hiện có 4"))

        // Watch on the other hand: no swing numbers now, and none taken from such sessions later.
        let otherHand = SessionRows(info: info(20, wrist: .left), rows: now.rows)
        XCTAssertEqual(SessionComparison.make(current: "s20", sessions: before + [otherHand]).map(\.metric), [.inRate])
        let mixed = before.map { SessionRows(info: info($0.info.sessionID == "s1" ? 1 : 2, wrist: .left), rows: $0.rows) }
        XCTAssertEqual(SessionComparison.make(current: "s20", sessions: mixed + [now])[1].earlier.count, 0)
    }

    func testTrialShowsNothingBeforeTheEnd() {
        var trial = Trial.draw(name: "n", oldWay: "a", newWay: "b", blocksPerArm: 3, strokesPerBlock: 10, seed: 7)
        XCTAssertEqual(trial.order.count, 26)
        var bundle = SessionBundle(info: info(1))
        bundle.sync = SyncRecord(a: 1, b: 0, status: .unverified)
        for block in 0..<26 {
            trial.record(index: block, sessionID: "s1")
            let start = Double(block) * 100
            bundle.blocks.append(BlockRecord(blockID: trial.blockID(block), trialID: trial.id, startT: start, endT: start + 50, drill: "n",
                                             arm: trial.order[block], plannedStrokes: 10, plannedBlocks: trial.order.count))
            for stroke in 0..<10 {
                let id = "\(block)-\(stroke)"
                let time = start + Double(stroke)
                bundle.events.append(StrokeEvent(eventID: id, tWatch: time, tVideo: time, peakDPS: 900, kind: .forehand, confidence: 1))
                bundle.outcomes.append(OutcomeRecord(eventID: id, tWatch: time, outcome: stroke < (trial.order[block] == "new" ? 8 : 6) ? .in : .net))
            }
        }
        XCTAssertNil(trial.nextIndex)
        let last = bundle.outcomes.removeLast()
        let before = TrialProgress.make(trial, bundles: [bundle])
        XCTAssertNil(before.report)
        XCTAssertEqual(before.ready, 25)
        XCTAssertEqual(before.unrecorded, ["s1": 1])
        bundle.outcomes.append(last)
        let done = TrialProgress.make(trial, bundles: [bundle])
        XCTAssertEqual(done.report?.verdict, .works)
        XCTAssertTrue(TrialAnswer(done.report!, unverified: done.unverifiedSessions).detail.contains("1 buổi chưa kiểm được giờ"))

        // A stroke added by hand belongs to its block and needs a result too.
        bundle.labels = [StrokeLabel(eventID: "mine", tWatch: 20, kind: .forehand, author: "player")]
        bundle.events.append(StrokeEvent(eventID: "mine", tWatch: 20, tVideo: 20, peakDPS: 900, kind: .forehand, confidence: 1))
        XCTAssertNil(TrialProgress.make(trial, bundles: [bundle]).report)
    }

    func testSwingIsHiddenWhenTheWatchIsOnTheOtherHand() {
        var bundle = SessionBundle(info: info(1, wrist: .left))
        bundle.events = [StrokeEvent(eventID: "a", tWatch: 1, tVideo: nil, peakDPS: 900, kind: .forehand, confidence: 1)]
        XCTAssertNil(StrokeItem.build(bundle, rows: bundle.rows)[0].peakDPS)
        bundle.info.watchWrist = .right
        XCTAssertEqual(StrokeItem.build(bundle, rows: bundle.rows)[0].peakDPS, 900)
    }

    func testCaptureSafety() {
        func stops(_ conditions: CaptureConditions) -> Bool { if case .stop = CaptureSafety.evaluate(conditions) { return true } else { return false } }
        XCTAssertEqual(CaptureSafety.evaluate(CaptureConditions()), .fine)
        XCTAssertTrue(stops(CaptureConditions(battery: 0.04)))
        XCTAssertFalse(stops(CaptureConditions(battery: 0.04, isCharging: true)))
        XCTAssertTrue(stops(CaptureConditions(freeBytes: 500_000_000)))
        XCTAssertTrue(stops(CaptureConditions(heat: .critical)))
    }

    func testWearerPolicy() {
        let last = Point2(x: 1, y: 4), near = Point2(x: 2, y: 5), far = Point2(x: 22, y: 5), outside = Point2(x: 60, y: 5)
        func decide(_ now: Double, _ people: [Point2], absent: Double? = nil) -> WearerPolicy.Decision {
            WearerPolicy.decide(lastSeen: (0, last), absentSince: absent, now: now, people: people)
        }
        XCTAssertEqual(decide(8, [near, far]), .resume(near))
        XCTAssertEqual(decide(8, [near, last]), .keepLooking)
        XCTAssertEqual(decide(30, [far]), .keepLooking)
        XCTAssertEqual(decide(30, [near]), .ask)
        XCTAssertEqual(decide(70, [far]), .ask)
        XCTAssertEqual(decide(70, [far], absent: 50), .keepLooking)
        XCTAssertEqual(decide(70, [outside]), .keepLooking)
    }
}
