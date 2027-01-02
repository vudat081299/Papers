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

    private func answer(_ sessions: [SessionRows]) -> MissAnswer {
        let found = SessionRows.miss(sessions)
        return MissAnswer(found.report, unverified: found.unverified)
    }

    private func tiredness(_ sessions: [SessionRows]) -> PlayerQuestion {
        let found = SessionRows.fatigue(sessions)
        return .tiredness(found.report, unverified: found.unverified)
    }

    func testMissAnswer() throws {
        func detail(_ answer: MissAnswer) -> String { answer.explanation.joined(separator: " ") }
        let clear = (1...4).map { SessionRows(info: info($0), rows: rows("s\($0)"), isUnverified: $0 == 2) }
        let found = answer(clear)
        let report = MissAnalysis.run(clear.flatMap(\.rows))
        XCTAssertTrue(found.state.isFound)
        XCTAssertTrue(detail(found).contains("400 cú trong 4 buổi"))
        XCTAssertTrue(detail(found).contains("chưa biết cái nào gây ra"))
        XCTAssertEqual(found.milestones, Milestones(available: 400, next: report.nextLook))
        XCTAssertTrue(detail(found).contains("1 buổi chưa kiểm được giờ"))
        XCTAssertFalse(detail(found).contains("chưa chấm đủ"))
        // Half of a further session changes nothing yet, whatever its place in the calendar.
        var half = SessionRows(info: info(0), rows: rows("s0"), isUnverified: true)
        for index in half.rows.indices where index % 4 < 2 { half.rows[index].outcome = nil }
        let waiting = answer([half] + clear)
        XCTAssertEqual(waiting.headline, found.headline)
        XCTAssertTrue(detail(waiting).contains("50 cú nằm trong buổi chưa chấm đủ"))
        XCTAssertTrue(detail(waiting).contains("1 buổi chưa kiểm được giờ"))
        // The answer rests on the first four sessions entered, not on the first four played.
        var late = SessionRows(info: info(0), rows: rows("s0"), isUnverified: true)
        for index in late.rows.indices { late.rows[index].recordedAt = 9 }
        XCTAssertEqual(SessionRows.unverified([late] + clear, used: 4), 1)
        XCTAssertEqual(SessionRows.unverified([late] + clear, used: 5), 2)
        // Forehands without a position are lost to the answer, and the player is told.
        var lost = clear
        for index in 0..<50 { lost[2].rows[index].depthM = nil }
        XCTAssertTrue(detail(answer(lost)).contains("50 trên 400 cú"))

        let same = answer((1...4).map { SessionRows(info: info($0), rows: rows("s\($0)", missRunning: 6, missStanding: 6)) })
        XCTAssertEqual(same.headline, "Chưa thấy khác biệt")
        XCTAssertFalse(detail(same).contains("bình thường"))

        // A session with only running forehands cannot be used, so it must not count as unverified either.
        let onlyRunning = SessionRows(info: info(9), rows: rows("s9").filter { $0.runMPS == 3 }, isUnverified: true)
        let dropped = answer([clear[0], onlyRunning])
        XCTAssertTrue(detail(dropped).contains("Bỏ 1 buổi"))
        XCTAssertFalse(detail(dropped).contains("chưa kiểm được giờ"))
        guard case .waiting = dropped.state else { return XCTFail("\(dropped.state)") }
    }

    func testTiredness() {
        func detail(_ question: PlayerQuestion) -> String { question.page.explanation.joined(separator: " ") }
        XCTAssertTrue(tiredness([SessionRows(info: info(1), rows: rows("s1"))]).scope.contains("Đặt tên bài tập"))
        let sessions = (1...4).map { SessionRows(info: info($0, drill: " chéo sân "), rows: rows("s\($0)"), isUnverified: true) }
            + [SessionRows(info: info(5, drill: "khác"), rows: rows("s5"), isUnverified: true)]
        let known = tiredness(sessions)
        XCTAssertTrue(known.scope.contains("4 buổi bài “chéo sân”"))
        XCTAssertTrue(detail(known).contains("4 buổi chưa kiểm được giờ"))
        let unsure = sessions.prefix(4).map { session -> SessionRows in
            var copy = session
            for index in copy.rows.indices where index % 5 == 0 { copy.rows[index].outcome = .unsure }
            return copy
        }
        XCTAssertTrue(detail(tiredness(Array(unsure))).contains("Không rõ"))
        XCTAssertTrue(detail(tiredness(Array(sessions.prefix(3)))).contains("ít nhất 4 buổi"))
    }

    func testComparison() {
        let needed = TennisConfig.unusualMinHistory
        let before = (1...needed).map { SessionRows(info: info($0, drill: "chéo sân "), rows: rows("s\($0)", swing: 1400 + Double($0))) }
        let now = SessionRows(info: info(20, drill: "chéo sân"), rows: rows("s20", missRunning: 20, missStanding: 18, swing: 2400))
        let made = SessionComparison.make(current: "s20", sessions: before + [now])
        XCTAssertEqual(made.map(\.metric), [.rate(.forehand), .swing(.forehand), .swing(.backhand)])
        XCTAssertEqual(made.map(\.verdict), [.low, .high, .notEnough])
        XCTAssertTrue(made[0].sentence.contains(Format.percent(made[0].usual!.upperBound)))
        XCTAssertNil(made[2].current)
        XCTAssertEqual(made[2].headline, "Buổi này chưa đủ \(TennisConfig.unusualMinStrokes) cú")
        XCTAssertTrue(made[1].headline.contains("cao hơn"))
        // Backhands have no part in the share of balls in.
        var more = now
        more.rows += rows("s20", missRunning: 0, missStanding: 0).map { row in
            var row = row
            row.kind = .backhand
            row.eventID += "b"
            return row
        }
        XCTAssertEqual(SessionComparison.make(current: "s20", sessions: before + [more])[0].current?.value, made[0].current?.value)

        // Another drill, or none, has nothing to do with this session.
        let other = SessionRows(info: info(9, drill: "giao bóng"), rows: rows("s9"))
        let few = SessionComparison.make(current: "s20", sessions: Array(before.prefix(4)) + [other, SessionRows(info: info(8), rows: rows("s8")), now])
        XCTAssertNil(few[0].usual)
        XCTAssertTrue(few[0].sentence.contains("hiện có 4"))
        XCTAssertTrue(few[0].headline.contains("4/\(needed) buổi"))
        XCTAssertTrue(few[0].sentence.contains("cần \(needed) buổi"))
        XCTAssertEqual(SessionComparison.make(current: "s20", sessions: before + [SessionRows(info: info(20), rows: now.rows)]).count, 0)

        // Watch on the other hand: no swing numbers now, and none taken from such sessions later.
        let otherHand = SessionRows(info: info(20, drill: "chéo sân", wrist: .left), rows: now.rows)
        XCTAssertEqual(SessionComparison.make(current: "s20", sessions: before + [otherHand]).map(\.metric), [.rate(.forehand)])
        let mixed = before.map { SessionRows(info: info($0.info.sessionID == "s1" ? 1 : 2, drill: "chéo sân", wrist: .left), rows: $0.rows) }
        XCTAssertEqual(SessionComparison.make(current: "s20", sessions: mixed + [now])[1].earlier.count, 0)

        // The racket in the other hand is another stroke, also where the swing says nothing.
        let otherRacket = before.map { session in
            var session = session
            session.info.racketHand = .left
            return session
        }
        let lonely = SessionComparison.make(current: "s20", sessions: otherRacket + [now])
        XCTAssertEqual(lonely.map(\.earlier.count), [0, 0, 0])
        XCTAssertEqual(SessionComparison.make(current: "s20", sessions: otherRacket + before + [now]).map(\.verdict), made.map(\.verdict))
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
        XCTAssertNil(before.result)
        XCTAssertFalse(TrialStage(trial, before).isOver, "played to the end, but a result is missing")
        XCTAssertEqual(before.ready, 25)
        XCTAssertEqual(before.unrecorded, ["s1": ["25-9"]])
        bundle.outcomes.append(last)
        let done = TrialProgress.make(trial, bundles: [bundle])
        XCTAssertEqual(done.result?.report.verdict, .works)
        XCTAssertTrue(TrialStage(trial, done).isOver)
        XCTAssertTrue(TrialAnswer(done.result!, unverified: done.unverifiedSessions).explanation.joined().contains("1 buổi chưa kiểm được giờ"))

        // A block in which nothing was hit can be played again; until then there is no report.
        var quiet = bundle
        quiet.events.removeAll { $0.eventID.hasPrefix("4-") }
        quiet.outcomes.removeAll { $0.eventID.hasPrefix("4-") }
        let stuck = TrialProgress.make(trial, bundles: [quiet])
        XCTAssertNil(stuck.result)
        XCTAssertEqual(stuck.void, [4])
        var again = trial
        again.replay(stuck.void)
        XCTAssertEqual(again.nextIndex, 4)

        // A stroke added by hand belongs to its block and needs a result too.
        bundle.labels = [StrokeLabel(eventID: "mine", tWatch: 20, kind: .forehand, author: "player")]
        bundle.events.append(StrokeEvent(eventID: "mine", tWatch: 20, tVideo: 20, peakDPS: 900, kind: .forehand, confidence: 1))
        XCTAssertNil(TrialProgress.make(trial, bundles: [bundle]).result)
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
        XCTAssertEqual(CaptureSafety.evaluate(CaptureConditions(heat: .critical)), .pause(.heat))
    }

    func testWearerPolicy() {
        let last = Point2(x: 1, y: 4), near = Point2(x: 2, y: 5), far = Point2(x: 22, y: 5), outside = Point2(x: 60, y: 5)
        func decide(_ now: Double, _ people: [Point2], absent: Double? = nil, known: [Point2] = [], company: Int = 1) -> WearerPolicy.Decision {
            WearerPolicy.decide(lastSeen: (0, last), absentSince: absent, now: now, people: people, known: known, company: .init(count: company))
        }
        XCTAssertEqual(decide(8, [near, far]), .resume(near))
        XCTAssertEqual(decide(8, [near, last]), .keepLooking, "one of them may be a second box for the same person")
        XCTAssertEqual(decide(8, [near, last], company: 2), .ask)
        XCTAssertEqual(decide(8, [near, last], known: [last], company: 2), .resume(near))
        XCTAssertEqual(decide(8, [near, far], company: 2), .keepLooking, "the other one may be the one in the picture")
        XCTAssertEqual(decide(8, [near, last], known: [last], company: 3), .keepLooking)
        XCTAssertEqual(decide(1, [near, Point2(x: 9, y: 10)], company: 2), .resume(near), "nobody walks that far in a second")
        XCTAssertEqual(decide(30, [far]), .keepLooking)
        XCTAssertEqual(decide(30, [near]), .ask)
        XCTAssertEqual(decide(70, [far]), .ask)
        XCTAssertEqual(decide(70, [far], absent: 50), .keepLooking)
        XCTAssertEqual(decide(70, [outside]), .keepLooking)

        // From the net the one who leaves is not seen any more, and the opponent may come instead.
        let volley = Point2(x: 8, y: 5)
        func fromNet(_ now: Double, _ lastSeen: Point2) -> WearerPolicy.Decision {
            WearerPolicy.decide(lastSeen: (0, lastSeen), absentSince: nil, now: now, people: [near], place: .net)
        }
        XCTAssertEqual(fromNet(2.5, volley), .resume(near), "back from a volley")
        XCTAssertEqual(fromNet(8, volley), .ask)
        XCTAssertEqual(fromNet(8, last), .resume(near))

        var company = WearerPolicy.Company()
        func saw(_ people: [Point2], _ now: Double, wearer: Bool = true) { company.saw(people, onHalfOf: last, at: now, isWearerThere: wearer) }
        let partner = Point2(x: 3, y: 8)
        saw([last, partner, far, outside], 100)
        XCTAssertEqual([company.count, company.possible], [1, 2], "one picture is not enough, but enough to be careful")
        saw([last, partner, far, outside], 100.5)
        XCTAssertEqual(company.count, 2)
        saw([last], 300)
        XCTAssertEqual(company.count, 2)
        saw([last], 401)
        XCTAssertEqual(company.count, 1)

        saw([last, near], 410)
        saw([last, near], 410.5)
        XCTAssertEqual([company.count, company.possible], [1, 1], "two boxes this close may be one person")
        saw([last], 412)
        XCTAssertNil(company.suspicion)
        saw([last, partner], 420)
        saw([partner], 425, wearer: false)
        XCTAssertEqual(company.possible, 2, "the wearer has left, not the partner")
        saw([last], 426)
        XCTAssertEqual(company.possible, 1)
        saw([last, partner], 430)
        company.doubt(at: 430)
        saw([last, partner], 430.5)
        XCTAssertTrue(company.isMixedUp)
    }
}
