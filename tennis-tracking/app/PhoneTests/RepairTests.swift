import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// Repairs by the player, and the ways that make recording results short.
final class RepairTests: XCTestCase {
    private func row(_ id: String, _ kind: StrokeKind = .forehand, minute: Double = 0, run: Double? = 3, depth: Double? = 1, outcome: ShotOutcome? = nil) -> ShotRow {
        ShotRow(eventID: id, sessionID: "s", kind: kind, swingDPS: 900, runMPS: run, depthM: depth, minute: minute, outcome: outcome)
    }

    func testManualClock() {
        let one = ManualClock.record(.init(tWatch: 100, tVideo: 5100))
        XCTAssertEqual(one.status, .unverified)
        XCTAssertEqual([one.a, one.b], [1, 5000])
        XCTAssertNil(one.holdoutErrorS)
        XCTAssertTrue(one.isManual)

        let agree = ManualClock.record(.init(tWatch: 100, tVideo: 5100), check: .init(tWatch: 1300, tVideo: 6300.09))
        XCTAssertEqual(agree.status, .ok)
        XCTAssertEqual(agree.holdoutErrorS!, 0.09, accuracy: 1e-9)
        XCTAssertEqual(agree.b, 5000)
        XCTAssertEqual(agree.anchors.map(\.use), [.fit, .check])

        let differ = ManualClock.record(.init(tWatch: 100, tVideo: 5100), check: .init(tWatch: 1300, tVideo: 6300.4))
        XCTAssertEqual(differ.status, .unverified)
        XCTAssertEqual(differ.holdoutErrorS!, 0.4, accuracy: 1e-9)
        XCTAssertEqual(ManualClock.record(.init(tWatch: 100, tVideo: 5100), check: .init(tWatch: 110, tVideo: 5110)).status, .unverified, "too close to prove anything")
        XCTAssertFalse(SyncRecord(a: 1, b: 0, status: .ok, anchors: Array(repeating: one.anchors[0], count: 3)).isManual)
    }

    func testManualClockSuggestsClearStrokesFromTheWholeSession() {
        let strokes = (0..<300).map { (index: Int) -> (id: String, t: Double, dps: Double) in
            (String(index), Double(index * 4 + index / 10 * 20), Double(900 + index % 7))
        }
        let chosen = ManualClock.suggestions(strokes).compactMap(Int.init)
        XCTAssertEqual(chosen.count, 8)
        XCTAssertTrue(chosen.allSatisfy { $0 % 10 == 0 }, "each follows a pause")
        XCTAssertGreaterThan(chosen.last! - chosen.first!, 200)
        XCTAssertEqual(ManualClock.suggestions([("a", 1, 500)]), ["a"])
        XCTAssertEqual(ManualClock.suggestions([]), [])
    }

    func testAddedStrokeBecomesTheOneItWasMeantFor() {
        let (old, new) = (SyncRecord(a: 1, b: 100, status: .unverified), SyncRecord(a: 1, b: 103, status: .ok))
        let found = StrokeEvent(eventID: "found", tWatch: 50, tVideo: 150, peakDPS: 900, kind: .unknown, confidence: 0)
        let labels = [StrokeLabel(eventID: "mine", tWatch: 53.1, kind: .backhand, author: "player"),
                      StrokeLabel(eventID: "alone", tWatch: 80, kind: .forehand, author: "player")]
        let outcomes = [OutcomeRecord(eventID: "mine", tWatch: 53.1, outcome: .out)]
        let moved = ManualClock.moveAdded(labels: labels, outcomes: outcomes, strokes: [found], from: old, to: new)
        XCTAssertEqual(moved.labels.map(\.eventID), ["found", "alone"])
        XCTAssertEqual(moved.labels.map(\.tWatch), [50, 77])
        XCTAssertEqual(moved.outcomes.map(\.eventID), ["found"])
        let both = outcomes + [OutcomeRecord(eventID: "found", tWatch: 50, outcome: .in)]
        let kept = ManualClock.moveAdded(labels: labels, outcomes: outcomes, strokes: [found], orphans: ["mine", "alone"], from: old, to: new)
        XCTAssertEqual(kept.labels, labels, "found in the motion once, so they stay on the Watch clock")
        XCTAssertEqual(kept.outcomes, outcomes)
        XCTAssertEqual(ManualClock.moveAdded(labels: labels, outcomes: both, strokes: [found], from: old, to: new).outcomes.map(\.outcome), [.in])
    }

    func testMarksPointAtTheStrokeJustPlayed() {
        let strokes = [(id: "a", t: 10.0), (id: "b", t: 14), (id: "c", t: 40)]
        XCTAssertEqual(Marks.strokes([15.5, 16, 39, 41, 5], in: strokes), ["b", "c"], "39 is 25 s after a stroke, 5 before any")
        XCTAssertEqual(Marks.strokes([50, 50.1], in: strokes), ["c"])
        XCTAssertEqual(Marks.strokes([50.1], in: strokes), [])

        var bundle = SessionBundle(info: SessionInfo(sessionID: "s", playerID: "p", racketHand: .right, watchWrist: .right))
        bundle.manifest = MotionManifest(sessionID: "s", sampleRate: 100, sampleCount: 0, firstT: 0, lastT: 60, gaps: [], marks: [15, 42], chunks: [])
        bundle.events = strokes.map { StrokeEvent(eventID: $0.id, tWatch: $0.t, tVideo: nil, peakDPS: 900, kind: .forehand, confidence: 1) }
        // A rejected stroke cannot be the one that was meant.
        bundle.labels = [StrokeLabel(eventID: "b", tWatch: 14, kind: .none, deleted: true, author: "player")]
        let items = StrokeItem.build(bundle, rows: bundle.rows)
        XCTAssertEqual(StrokeFilter(onlyMarked: true).apply(items).map(\.id), ["a", "c"])
        XCTAssertEqual(StrokeFilter(onlyMarked: true).activeCount, 1)
        XCTAssertEqual(SessionRows(bundle).marked, ["a", "c"])
    }

    func testForehandQueue() {
        let rows = [row("noPlace", minute: 1, run: nil, depth: nil), row("between", minute: 2, run: 1.5), row("late", minute: 9), row("early", minute: 3, run: 0.5),
                    row("done", minute: 4, outcome: .in), row("backhand", .backhand, minute: 5)]
        XCTAssertEqual(OutcomeQueue.forehands(rows), ["early", "late", "noPlace", "between"])
        XCTAssertEqual(OutcomeQueue.ground(rows), ["early", "late", "noPlace", "between", "backhand"])
        XCTAssertEqual(OutcomeQueue.open(rows, among: ["done", "backhand", "late"]), ["backhand", "late"])

        func needed(_ available: Int, running: Int, next: Int?, _ verdict: MissVerdict = .notEnough) -> Int {
            OutcomeQueue.needed(MissReport(verdict: verdict, n: available, runningCount: running, standingCount: available - running, sessions: 1,
                                           droppedSessions: 0, unsureCount: 0, recordedCount: available, available: available, nextLook: next))
        }
        XCTAssertEqual(needed(100, running: 50, next: 240), 140)
        XCTAssertEqual(needed(300, running: 10, next: nil), 20)
        XCTAssertEqual(needed(300, running: 100, next: 480, .noDifferenceSeen), 180)
    }

    func testBegunSessionsComeFirst() {
        func session(_ id: String, open: Int, done: Int, filmed: Set<String>? = nil) -> SessionRows {
            let rows = (0..<open + done).map { row("\(id)\($0)", minute: Double($0), outcome: $0 < done ? .in : nil) }
            return SessionRows(info: SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right), rows: rows, filmed: filmed)
        }
        let all = [session("full", open: 0, done: 5), session("small", open: 3, done: 0), session("big", open: 90, done: 0),
                   session("nearly", open: 10, done: 90), session("begun", open: 20, done: 10), session("noVideo", open: 50, done: 10, filmed: [])]
        let order = OutcomeQueue.sessions(all)
        XCTAssertEqual(order.map(\.session.info.sessionID), ["begun", "big", "nearly", "small"])
        XCTAssertEqual(order.map(\.open), [20, 90, 10, 3])
    }

    func testNoteOfTheWalk() {
        func report(_ verdict: MissVerdict, n: Int, next: Int?, unfinished: Int = 0) -> MissReport {
            MissReport(verdict: verdict, n: n, runningCount: n / 2, standingCount: n - n / 2, sessions: 2, droppedSessions: 0,
                       unsureCount: 40, recordedCount: 300, available: n, nextLook: next, unfinished: unfinished)
        }
        let start = report(.notEnough, n: 100, next: 240, unfinished: 30)
        let note = OutcomeQueue.note(start, before: start)
        XCTAssertTrue(note.contains("ít nhất 110 cú"))
        XCTAssertTrue(note.contains("30 cú nằm trong buổi chưa chấm đủ"))
        XCTAssertFalse(OutcomeQueue.note(report(.notEnough, n: 100, next: 240), before: start).contains("chưa chấm đủ"))
        XCTAssertTrue(OutcomeQueue.note(report(.notEnough, n: 100, next: 240, unfinished: 200), before: start).contains("ít nhất 1 cú"))
        let reached = report(.noDifferenceSeen, n: 250, next: 480)
        XCTAssertTrue(OutcomeQueue.note(reached, before: start).contains("Đã đủ cú"))
        XCTAssertTrue(OutcomeQueue.note(reached, before: reached).contains("ít nhất 230 cú"))
        let unclear = OutcomeQueue.note(report(.tooManyUnsure, n: 250, next: nil), before: start)
        XCTAssertTrue(unclear.contains("40 trên 300 cú"))
        XCTAssertFalse(unclear.contains("Đã đủ cú"))
    }

    func testNotInThePictureEndsTheQuestion() {
        func point(_ t: Double, _ x: Double) -> PositionRecord { PositionRecord(tVideo: t, point: Point2(x: x, y: 4)) }
        var work = SessionWork()
        work.positionsDone = true
        work.locatedUntil = 1000
        work.unsure = [.init(tVideo: 100, track: [point(100, 1), point(100.2, 3), point(400, 5)]), .init(tVideo: 500, track: [point(500, 2)])]
        var positions = [PositionRecord(tVideo: 100, point: nil), PositionRecord(tVideo: 400, point: nil)]
        var answered = work
        WearerReply.apply([WearerReply(askedAt: 100, answers: [.init(tVideo: 100, position: nil)])], to: &answered, positions: &positions)
        XCTAssertTrue(answered.positionsDone)
        XCTAssertEqual(answered.unsure.map(\.tVideo), [500])
        XCTAssertEqual(answered.wearer, [.init(tVideo: 100, position: nil, absentUntil: 400)])
        XCTAssertFalse(positions.contains(where: \.seen))

        // The still shown was a key frame a moment later, where the same person had moved on.
        answered = work
        WearerReply.apply([WearerReply(askedAt: 100, answers: [.init(tVideo: 100.2, position: Point2(x: 3, y: 4))])], to: &answered, positions: &positions)
        XCTAssertTrue(answered.positionsDone)
        XCTAssertEqual(positions.filter(\.seen).count, 3)

        // Not there at first, then shown on a later frame: looked at again from the question on.
        answered = work
        WearerReply.apply([WearerReply(askedAt: 100, answers: [.init(tVideo: 100, position: nil), .init(tVideo: 220, position: Point2(x: 9, y: 4))])],
                          to: &answered, positions: &positions)
        XCTAssertFalse(answered.positionsDone)
        XCTAssertEqual(answered.locatedUntil, 100)
        XCTAssertEqual(answered.wearer.map(\.absentUntil), [220, nil])
        XCTAssertTrue(answered.unsure.isEmpty)
    }

    func testCorrectedWristSurvivesFilesThatStillArrive() async throws {
        let fixture = try SessionFixture(claps: false)
        let (repository, id) = (fixture.repository, fixture.id)
        let fromWatch = SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right)
        try await fixture.send(chunks: [0], manifest: false, session: fromWatch)
        try await repository.setHands(racket: .right, watch: .left, session: id)
        try await fixture.send(session: fromWatch)
        let info = try await repository.info(id)
        XCTAssertEqual(info?.watchWrist, .left)
    }

    func testSwappedNamesAreNoticed() {
        func item(_ model: StrokeKind, _ kind: StrokeKind, corrected: Bool = true) -> StrokeItem {
            StrokeItem(id: UUID().uuidString, tWatch: 0, kind: kind, modelKind: model, minute: 0, isCorrected: corrected)
        }
        let swaps = [item(.forehand, .backhand), item(.backhand, .forehand), item(.forehandVolley, .backhandVolley)]
        let info = SessionInfo(sessionID: "s", playerID: "p", racketHand: .right, watchWrist: .right)
        func asks(_ items: [StrokeItem], _ work: SessionWork = SessionWork()) -> Bool { HandCheck(info: info, work: work, items: items) != nil }
        XCTAssertTrue(asks(swaps))
        XCTAssertFalse(asks(Array(swaps.prefix(2))))
        XCTAssertFalse(asks(swaps + (0..<3).map { _ in item(.forehand, .forehandVolley) }))
        var answered = SessionWork()
        answered.handsConfirmed = true
        XCTAssertFalse(asks(swaps, answered))
    }

    func testTheQuestionSaysWhatToChoose() throws {
        func text(_ hands: HandVerdict?, racket: Hand = .right, watch: Hand = .right) -> String? {
            var work = SessionWork()
            work.hands = hands
            return HandCheck(info: SessionInfo(sessionID: "s", playerID: "p", racketHand: racket, watchWrist: watch), work: work, items: [])?.text
        }
        XCTAssertTrue(try XCTUnwrap(text(.racketHandSwapped)).contains("chọn tay trái"))
        XCTAssertTrue(try XCTUnwrap(text(.racketHandSwapped, racket: .left, watch: .left)).contains("chọn tay phải"))
        XCTAssertTrue(try XCTUnwrap(text(.onRacketHand, racket: .left)).contains("cùng một tay"))
        XCTAssertTrue(try XCTUnwrap(text(.notOnRacketHand)).contains("hai tay khác nhau"))
        for quiet in [HandVerdict.fine, .tooFew, nil] { XCTAssertNil(text(quiet)) }
    }

    func testTheAnswerAboutTheHandsIsKept() async throws {
        let fixture = try SessionFixture(claps: false)
        let (repository, id) = (fixture.repository, fixture.id)
        try await fixture.send()
        let file = StrokeFile(modelVersion: "m", strokes: [])
        try await repository.saveStrokes(file, hands: .racketHandSwapped, from: repository.bundle(id))
        try await repository.updateWork(id) { $0.handsConfirmed = true }
        try await repository.saveStrokes(file, hands: .racketHandSwapped, from: repository.bundle(id))
        var work = try await repository.work(id)
        XCTAssertEqual(work.hands, .racketHandSwapped)
        XCTAssertTrue(work.handsConfirmed)
        // Other hands are another question.
        try await repository.setHands(racket: .left, watch: .left, session: id)
        work = try await repository.work(id)
        XCTAssertNil(work.hands)
        XCTAssertFalse(work.handsConfirmed)
    }

    func testWeeklyLoad() {
        let now = Date(timeIntervalSince1970: 1_800_000_000)
        func load(_ sessions: [(Double, Int)]) -> WeeklyLoad {
            WeeklyLoad(sessions.map { (date: now.addingTimeInterval(-$0.0 * 86_400), strokes: $0.1) }, now: now)
        }
        let jump = load([(1, 300), (3, 300), (9, 200), (15, 200), (25, 200), (40, 999)])
        XCTAssertEqual(jump.counts, [600, 200, 200, 200])
        XCTAssertTrue(jump.isJump)
        XCTAssertTrue(jump.note!.contains("600 cú"))
        XCTAssertNil(load([(1, 300), (9, 200), (15, 200), (25, 200)]).note)
        XCTAssertNil(load([(1, 900), (9, 100), (15, 100)]).note, "the week of the first session is not whole")
        XCTAssertTrue(load([(1, 900), (9, 100), (15, 100), (22, 100)]).isJump, "weeks before the first session do not count")
        XCTAssertEqual(load([(1, 100), (9, 100), (15, 100), (22, 100)]).usual, 100)
        for every in stride(from: 1.0, through: 7, by: 0.25) {
            for since in stride(from: 0.0, to: every, by: 0.25) {
                for sessions in 1...30 {
                    XCTAssertFalse(load((0..<sessions).map { (since + Double($0) * every, 200) }).isJump, "steady: every \(every) days, \(sessions) sessions")
                }
            }
        }
        XCTAssertEqual(load([]).counts, [0, 0, 0, 0])
    }

    func testNegativeTrialIsNoReasonToStop() {
        let report = TrialReport(verdict: .worse, oldBlocks: 13, newBlocks: 13, oldStrokes: 130, newStrokes: 130, diff: -0.2, p: 0.01)
        let blocks = (0..<26).map { TrialBlock(arm: $0 % 2 == 0 ? "new" : "old", in: $0 % 2 == 0 ? 5 : 7, total: 10) }
        let result = TrialProgress.Result(report: report, blocks: blocks)
        let answer = TrialAnswer(result, change: .technique)
        XCTAssertEqual(answer.headline, "Cách mới chưa tốt hơn lúc này")
        XCTAssertTrue(answer.cautions[0].contains("trước khi tốt lên"))
        XCTAssertTrue(answer.cautions.contains(TrialAnswer.countsOnlyIn))
        XCTAssertFalse(TrialAnswer(result, change: .tactic).cautions[0].contains("kỹ thuật"))
    }

    func testWearerGuess() {
        let last = Point2(x: 2, y: 4), near = Point2(x: 4, y: 6), far = Point2(x: 22, y: 4), outside = Point2(x: 60, y: 4)
        XCTAssertEqual(WearerPolicy.guess(lastSeen: last, people: [far, near, outside]), near)
        XCTAssertEqual(WearerPolicy.guess(lastSeen: last, people: [far, outside]), far)
        XCTAssertNil(WearerPolicy.guess(lastSeen: nil, people: [outside]))
    }

    func testOlderPrivateStateIsStillRead() async throws {
        let folder = SessionFixture.temporary()
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try Data(#"{"droppedFrames": 7, "positionsDone": true, "wearer": [{"tVideo": 12.25}]}"#.utf8).write(to: folder.appendingPathComponent("s.json"))
        let work = try await SessionRepository(sessions: SessionFixture.temporary(), work: folder).work("s")
        XCTAssertEqual(work.droppedFrames, 7)
        XCTAssertTrue(work.positionsDone)
        XCTAssertEqual(work.wearer.map(\.tVideo), [12.25])
        XCTAssertEqual(work.unsure, [])
    }

    #if canImport(Darwin)
    func testOnlyVideosStayOutOfTheBackup() async throws {
        let fixture = try SessionFixture()
        try await fixture.send()
        try await fixture.addVideo()
        fixture.repository.excludeVideoFromBackup(fixture.id)
        func isExcluded(_ name: String) throws -> Bool? {
            try fixture.repository.folder(fixture.id).appendingPathComponent(name).resourceValues(forKeys: [.isExcludedFromBackupKey]).isExcludedFromBackup
        }
        XCTAssertEqual(try isExcluded(SessionStore.File.video), true)
        XCTAssertEqual(try isExcluded(SessionStore.File.session), false)
        XCTAssertEqual(try isExcluded("motion"), false)
    }
    #endif

    func testOldTrialsWithoutAKindOfChangeAreRead() throws {
        let trial = Trial.draw(name: "n", oldWay: "a", newWay: "b", blocksPerArm: 13, strokesPerBlock: 10, change: .tactic, seed: 1)
        var stored = try JSONSerialization.jsonObject(with: TennisJSON.encode(trial)) as! [String: Any]
        XCTAssertEqual(stored["change"] as? String, "tactic")
        stored["change"] = nil
        XCTAssertNil(try TennisJSON.decode(Trial.self, from: JSONSerialization.data(withJSONObject: stored)).change)
    }
}
