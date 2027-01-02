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
