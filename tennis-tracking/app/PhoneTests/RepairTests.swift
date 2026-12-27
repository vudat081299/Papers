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
        XCTAssertEqual(OutcomeQueue.open(rows, among: ["done", "backhand", "late"]), ["backhand", "late"])

        func needed(_ available: Int, running: Int, next: Int?, _ verdict: MissVerdict = .notEnough) -> Int {
            OutcomeQueue.needed(MissReport(verdict: verdict, n: available, runningCount: running, standingCount: available - running, sessions: 1,
                                           droppedSessions: 0, unsureCount: 0, recordedCount: available, available: available, nextLook: next))
        }
        XCTAssertEqual(needed(100, running: 50, next: 240), 140)
        XCTAssertEqual(needed(300, running: 10, next: nil), 20)
        XCTAssertEqual(needed(300, running: 100, next: 480, .noDifferenceSeen), 180)
    }

    func testSwappedNamesAreNoticed() {
        func item(_ model: StrokeKind, _ kind: StrokeKind, corrected: Bool = true) -> StrokeItem {
            StrokeItem(id: UUID().uuidString, tWatch: 0, kind: kind, modelKind: model, confidence: 1, minute: 0, isCorrected: corrected)
        }
        let swaps = [item(.forehand, .backhand), item(.backhand, .forehand), item(.forehandVolley, .backhandVolley)]
        XCTAssertTrue(HandCheck.looksSwapped(swaps))
        XCTAssertFalse(HandCheck.looksSwapped(Array(swaps.prefix(2))))
        XCTAssertFalse(HandCheck.looksSwapped(swaps + (0..<3).map { _ in item(.forehand, .forehandVolley) }))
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
        XCTAssertNil(load([(1, 900), (9, 100)]).note, "one earlier week is no habit")
        XCTAssertTrue(load([(1, 900), (9, 100), (15, 100)]).isJump, "weeks before the first session do not count")
        XCTAssertEqual(load([]).counts, [0, 0, 0, 0])
    }

    func testNegativeTrialIsNoReasonToStop() {
        let report = TrialReport(verdict: .worse, oldBlocks: 13, newBlocks: 13, oldStrokes: 130, newStrokes: 130, diff: -0.2, p: 0.01)
        let answer = TrialAnswer(report, unverified: 0, change: .technique)
        XCTAssertEqual(answer.headline, "Cách mới chưa tốt hơn lúc này")
        XCTAssertTrue(answer.detail.contains("trước khi tốt lên"))
        XCTAssertTrue(answer.detail.contains(TrialAnswer.countsOnlyIn))
        XCTAssertFalse(TrialAnswer(report, unverified: 0, change: .tactic).detail.contains("kỹ thuật"))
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
        let work = await SessionRepository(sessions: SessionFixture.temporary(), work: folder).work("s")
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
