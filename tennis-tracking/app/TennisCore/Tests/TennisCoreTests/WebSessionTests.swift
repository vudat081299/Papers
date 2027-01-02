import Foundation
import XCTest
@testable import TennisCore

/// A session that came back from the web.
final class WebSessionTests: XCTestCase {
    private func load() throws -> [WebSession] {
        struct Fixture: Decodable { let expected: WebExport }
        return try Fixtures.load(Fixture.self, "web-export.json").expected.sessions
    }

    private func edit(_ field: String, _ value: String?, _ stroke: WebStroke, t: Double? = nil, id: String? = nil, at: String = "2026-01-03T08:00:00Z") -> StrokeEdit {
        StrokeEdit(sessionID: "s", strokeID: id ?? stroke.id, field: field, value: value, was: nil, tS: t ?? stroke.t, editID: "e", updatedAt: at)
    }

    /// A session with a stroke the app named, one with a result and one the player added.
    private func session() throws -> WebSession {
        var web = try XCTUnwrap(load().first { $0.strokes.count > 2 })
        web.strokes = Array(web.strokes.prefix(3))
        for (index, t) in [10.0, 20, 30].enumerated() {
            (web.strokes[index].id, web.strokes[index].t) = ("\(index)", t)
            (web.strokes[index].kind, web.strokes[index].modelKind) = (.forehand, .forehand)
            (web.strokes[index].corrected, web.strokes[index].outcome) = (false, nil)
        }
        (web.strokes[1].kind, web.strokes[1].corrected, web.strokes[1].outcome) = (.backhand, true, .in)
        (web.strokes[2].modelKind, web.strokes[2].confidence, web.strokes[2].corrected) = (nil, nil, true)
        return web
    }

    func testARowReadsBackAsItWasSent() throws {
        for session in try load() {
            XCTAssertTrue(try TennisJSON.decode(WebSession.self, from: JSONEncoder().encode(session)) == session)
        }
    }

    func testTheEffortOfARow() throws {
        for web in try load() {
            let health = SessionHealth(web: web, hrMax: 190)
            XCTAssertEqual(health.energyKcal, web.energyKcal)
            XCTAssertEqual(health.watchM, web.distanceWatchM)
            XCTAssertEqual(health.bpmMax, web.heart?.bpm.max())
            XCTAssertEqual(health.videoM == nil, web.track == nil)
            XCTAssertEqual(health.playedS, SessionHealth.played(durationS: web.durationS, gapS: web.gapS, filmS: web.filmS, filmPausedS: web.filmPausedS))
        }
    }

    // MARK: Edits on top

    func testEditsAreLaidOverASession() throws {
        let web = try session()
        let laid = web.laying([edit("kind", "overhead", web.strokes[0]), edit("outcome", "net", web.strokes[0]),
                               edit("outcome", nil, web.strokes[1]), edit("kind", nil, web.strokes[1]),
                               edit("kind", nil, web.strokes[2]),
                               edit("outcome", "let", web.strokes[0]), edit("outcome", "in", web.strokes[0], t: 300, id: "nowhere")])
        var expected = web
        (expected.strokes[0].kind, expected.strokes[0].corrected, expected.strokes[0].outcome) = (.overhead, true, .net)
        (expected.strokes[1].kind, expected.strokes[1].corrected, expected.strokes[1].outcome) = (.forehand, false, nil)
        XCTAssertTrue(laid == expected, "the stroke added by hand has no guess to go back to")
        XCTAssertTrue(web.laying([]) == web)
        XCTAssertEqual(web.laying([edit("outcome", "out", web.strokes[2], t: 30.2, id: "other")]).strokes.map(\.outcome), [nil, .in, .out])
        XCTAssertEqual(web.laying([edit("outcome", "out", web.strokes[0], at: "2026-01-03T09:00:00Z"), edit("outcome", "in", web.strokes[0])]).strokes[0].outcome, .out)
    }

    // MARK: A session of another phone, or of this one before

    /// The recording arrives from the Watch again, and its strokes get other ids and times a little off.
    func testWhatThePlayerSaidComesBackIntoANewRecording() throws {
        let web = try session()
        let edits = web.playerEdits
        XCTAssertEqual(edits.map(\.field), ["kind", "outcome", "kind"])
        let start = try XCTUnwrap(Timestamp.date(web.startedAt)).timeIntervalSince1970
        XCTAssertEqual(edits.map(\.time), [start + 20, start + 20, start + 30])
        let strokes = [110.1, 120.1].enumerated().map { StrokeEvent(eventID: "new\($0)", tWatch: $1, tVideo: nil, peakDPS: 1, kind: .forehand, confidence: 1) }
        let merge = EditMerge(edits, strokes: strokes, labels: [], outcomes: [], startT: 100, done: [:], clashes: [])
        XCTAssertEqual(merge.labels.map(\.eventID), ["new1", "2"])
        XCTAssertEqual(merge.labels.map(\.kind), [.backhand, .forehand])
        XCTAssertEqual(merge.outcomes.map(\.eventID), ["new1"])
        XCTAssertEqual(merge.clashes, [])
    }

    func testWhatIsOnThisPhoneStaysAndTheDifferenceIsKept() throws {
        let web = try session()
        let strokes = [StrokeEvent(eventID: "1", tWatch: 120, tVideo: nil, peakDPS: 1, kind: .forehand, confidence: 1)]
        // The player says that the app was right, and the row says something else.
        let labels = [StrokeLabel(eventID: "1", tWatch: 120, kind: .forehand, author: "player")]
        let outcomes = [OutcomeRecord(eventID: "1", tWatch: 120, outcome: .net)]
        let merge = EditMerge(web.playerEdits, strokes: strokes, labels: labels, outcomes: outcomes, startT: 100, done: [:], clashes: [])
        XCTAssertEqual(merge.labels.first { $0.eventID == "1" }, labels[0])
        XCTAssertEqual(merge.outcomes, outcomes)
        XCTAssertEqual(merge.clashes.map(\.web), ["backhand", "in"])
        XCTAssertEqual(merge.clashes.map(\.tookWeb), [false, false])
    }

    // MARK: Two phones with the same recording

    /// Phone A takes "net" from the page, the player changes it to "in" there, and A sends the session. Then B hears of the edit.
    func testWhatWasChangedAfterTheEditWasTakenReachesTheOtherPhone() throws {
        var row = try session()
        let strokes = [StrokeEvent(eventID: "0", tWatch: 110, tVideo: nil, peakDPS: 1, kind: .forehand, confidence: 1)]
        func merge(_ edits: [StrokeEdit], after old: EditMerge?) -> EditMerge {
            EditMerge(edits, strokes: strokes, labels: old?.labels ?? [], outcomes: old?.outcomes ?? [], startT: 100, done: old?.done ?? [:], clashes: old?.clashes ?? [])
        }
        let waiting = [edit("outcome", "net", row.strokes[0]), edit("kind", "overhead", row.strokes[0])]
        XCTAssertEqual(row.current(waiting), waiting, "nobody has taken them yet")
        (row.strokes[0].outcome, row.strokes[0].kind, row.strokes[0].corrected) = (.in, .backhand, true)
        let taken = waiting.map { one in var one = one; one.takenAt = "2026-01-03T08:05:00Z"; return one }

        // B has not heard of it before, or took it at the same time as A.
        for before in [nil, merge(waiting, after: nil)] {
            let b = merge(row.current(taken), after: before)
            XCTAssertEqual(b.outcomes.map(\.outcome), [.in])
            XCTAssertEqual(b.labels.map(\.kind), [.backhand])
            XCTAssertEqual(b.clashes, [])
            XCTAssertEqual(merge(row.current(taken), after: b), b, "once")
            // Before B sends, it meets the row: nothing differs, so the server keeps "in".
            let met = EditMerge(row.playerEdits.filter { $0.strokeID == "0" }, strokes: strokes, labels: b.labels, outcomes: b.outcomes, startT: 100, done: [:], clashes: [])
            XCTAssertEqual([met.outcomes.map(\.outcome.rawValue), met.labels.map(\.kind.rawValue)], [["in"], ["backhand"]])
            XCTAssertEqual(met.clashes, [])
            // Taken back on A later on.
            var later = row
            (later.strokes[0].outcome, later.strokes[0].kind, later.strokes[0].corrected) = (nil, .forehand, false)
            let cleared = merge(later.current(taken), after: b)
            XCTAssertTrue(cleared.outcomes.isEmpty && cleared.labels.isEmpty)
        }
        XCTAssertEqual(merge(row.current(taken), after: nil).settled, [], "the server knows already")
        row.strokes.removeFirst()
        XCTAssertEqual(row.current(taken), [], "rejected on A")
    }

    func testAnOwnChangeOnTheOtherPhoneIsNotOverwrittenSilently() throws {
        var row = try session()
        var one = edit("outcome", "net", row.strokes[0])
        one.takenAt = "2026-01-03T08:05:00Z"
        row.strokes[0].outcome = .in
        let strokes = [StrokeEvent(eventID: "0", tWatch: 110, tVideo: nil, peakDPS: 1, kind: .forehand, confidence: 1)]
        for (at, kept) in [(one.time + 60, ShotOutcome.out), (one.time - 60, .in)] {
            let b = EditMerge(row.current([one]), strokes: strokes, labels: [], outcomes: [OutcomeRecord(eventID: "0", tWatch: 110, outcome: .out, updatedAt: at)],
                              startT: 100, done: [:], clashes: [])
            XCTAssertEqual(b.outcomes.map(\.outcome), [kept])
            XCTAssertEqual(b.clashes.map { [$0.here, $0.web] }, [["out", "in"]])
        }
    }

    // MARK: Curves in their own file

    func testTheCurvesAreKeptApart() throws {
        for web in try load() {
            let (session, curves) = web.withoutCurves()
            XCTAssertTrue(session.strokes.allSatisfy { $0.curve == nil })
            XCTAssertEqual(curves.curves.count, web.strokes.filter { $0.curve != nil }.count)
            for (old, new) in zip(web.strokes, session.strokes) {
                guard let record = curves.curves.first(where: { $0.eventID == old.id }) else { XCTAssertEqual(new, old); continue }
                XCTAssertEqual(record, CurveFile.Record(eventID: old.id, tWatch: old.t, curve: try XCTUnwrap(old.curve),
                                                        path: WristRecord(snapS: old.snapS, wrist: old.wrist, heightDeg: old.heightDeg, rollDeg: old.rollDeg, face: old.face, top: old.top)))
                var back = new
                (back.curve, back.wrist) = (old.curve, old.wrist)
                XCTAssertEqual(back, old, "nothing else is taken away")
            }
        }
        XCTAssertTrue(try load().contains { !$0.withoutCurves().curves.curves.isEmpty })
    }
}
