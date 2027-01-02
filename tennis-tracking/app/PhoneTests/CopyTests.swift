import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// A session that is only on the web, as this phone keeps and reads it.
final class CopyTests: XCTestCase {
    private let folder = SessionFixture.temporary()
    private lazy var copies = CopyStore(folder: folder, build: "1")
    private let repository = SessionRepository(sessions: SessionFixture.temporary(), work: SessionFixture.temporary())
    private var library: SessionLibrary { SessionLibrary(own: repository, copies: copies) }

    /// A whole session: film, places, heart, results, a stroke the player named, one they added and one they marked.
    private func record(_ id: String = "one", into repository: SessionRepository? = nil) async throws -> WebSession {
        let repository = repository ?? SessionRepository(sessions: SessionFixture.temporary(), work: SessionFixture.temporary())
        try await repository.create(SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right, startedAt: "2026-01-02T08:00:00Z", watchModel: "Watch7,5", drill: "Rally"))
        let times = stride(from: 110.0, to: 155, by: 5)
        let strokes = times.enumerated().map {
            StrokeEvent(eventID: "s\($0)", tWatch: $1, tVideo: $1 + 900, peakDPS: 800 + Double($0) * 10, kind: $0 == 8 ? .none : $0 % 3 == 0 ? .backhand : .forehand, confidence: 0.8)
        }
        try await repository.write(StrokeFile(modelVersion: "m", strokes: strokes), SessionStore.File.strokes, session: id)
        try await repository.write(MotionManifest(sessionID: id, sampleRate: 100, sampleCount: 6000, firstT: 100, lastT: 160, gaps: [MotionGap(afterSeq: 5, seconds: 2)], marks: [116], chunks: [],
                                                  device: .appleWatch(id: "w", model: "Watch7,5", os: nil, wrist: .right, readsHeart: true),
                                                  heart: stride(from: 100.0, to: 160, by: 5).map { HeartReading(t: $0, bpm: 90 + Int($0 / 4)) }, energyKcal: 41, distanceM: 120), SessionStore.File.manifest, session: id)
        try await repository.write(FilmRecord(device: .iPhone(id: "f", model: nil, os: nil, videoHeight: 1080, frameRate: 60, audioRate: nil), keeps: .all, fromT: 1000, toT: 1060, pausedS: 1), SessionStore.File.film, session: id)
        try FrameTimes.encode((0..<3600).map { 1000 + Double($0) / 60 }).write(to: repository.folder(id).appendingPathComponent(SessionStore.File.frames))
        try await repository.write(SyncRecord(a: 1, b: 900, status: .unverified), SessionStore.File.sync, session: id)
        let places = (0..<600).map { PositionRecord(tVideo: 1000 + Double($0) / 10, point: Point2(x: -1 + sin(Double($0) / 15), y: 4 + cos(Double($0) / 11))) }
        try await repository.write(places, SessionStore.File.positions, session: id)
        try await repository.write(PlayFile(hits: [1010, 1015], plays: [PlayRecord(startT: 1007, endT: 1018, hits: 2, strokes: 2, sure: true)]), SessionStore.File.plays, session: id)
        try await repository.write(CurveFile(curves: strokes.map { .init(eventID: $0.eventID, tWatch: $0.tWatch, curve: (0..<101).map { $0 * 9 }, path: WristRecord(snapS: 0.1, wrist: String(repeating: "A", count: 40), heightDeg: 3, rollDeg: 4)) }),
                                   SessionStore.File.curves, session: id)
        _ = try await repository.saveLabels([StrokeLabel(eventID: "s1", tWatch: 115, kind: .overhead, author: "player"), StrokeLabel(eventID: "mine", tWatch: 127, kind: .forehand, author: "player")], session: id)
        _ = try await repository.saveOutcomes(.net, [("s2", 120), ("mine", 127)], session: id)
        let web = try await repository.webSession(repository.bundle(id))
        return try XCTUnwrap(web)
    }

    private func row(_ web: WebSession, hash: String = "h") throws -> CloudSession {
        let data = Data(#"{"hash":"\#(hash)","data":"#.utf8) + (try JSONEncoder().encode(web)) + Data("}".utf8)
        return try JSONDecoder().decode(CloudSession.self, from: data)
    }

    private func keep(_ web: WebSession, hash: String = "h") async throws {
        try await copies.belong(to: "user-a")
        try await copies.save(row(web, hash: hash), as: web.sessionID)
    }

    /// Deleted on the web page while it is on screen: it stays there until the page is closed, and nobody reads of a damaged file.
    @MainActor
    func testACopyThatGoesAwayLeavesItsPageAsItWas() async throws {
        let app = AppModel(repository: repository, support: folder)
        try await app.library.copies.belong(to: "user-a")
        try await app.library.copies.save(row(record()), as: "one")
        await app.reload()
        let model = ReviewModel(app: app, sessionID: "one")
        await model.load()
        XCTAssertTrue(model.isReadOnly)
        XCTAssertEqual(model.card?.isCopy, true)
        let items = model.items
        await app.library.copies.remove(["one"])
        await app.reload()
        await model.load()
        XCTAssertNil(model.card, "what closes the page")
        XCTAssertFalse(model.loadFailed)
        XCTAssertEqual(model.items, items)

        let other = ReviewModel(app: app, sessionID: "one")
        await other.load()
        XCTAssertTrue(other.loadFailed)
    }

    /// Everything on the screens is exactly what the web says.
    func testACopyShowsTheNumbersOfTheWeb() async throws {
        let original = SessionRepository(sessions: SessionFixture.temporary(), work: SessionFixture.temporary())
        let web = try await record(into: original)
        try await keep(web)
        let bundle = try await library.bundle("one"), rows = bundle.rows
        XCTAssertTrue(bundle.isCopy)
        XCTAssertEqual(rows.map(\.eventID), web.strokes.map(\.id))
        XCTAssertEqual(rows.map(\.kind), web.strokes.map(\.kind))
        XCTAssertEqual(rows.map(\.outcome), web.strokes.map(\.outcome))
        XCTAssertEqual(rows.map(\.runMPS), web.strokes.map(\.runMPS))
        XCTAssertEqual(rows.map(\.depthM), web.strokes.map(\.depthM))
        XCTAssertEqual(rows.map(\.filmed), web.strokes.map(\.filmed))
        XCTAssertEqual(rows.map { Int($0.swingDPS) }, web.strokes.map { $0.swingDPS ?? 0 })
        XCTAssertTrue(rows.contains { $0.runMPS != nil } && rows.contains { $0.depthM != nil })

        let items = StrokeItem.build(bundle, rows: rows)
        XCTAssertEqual(items.map(\.place?.x), web.strokes.map(\.x))
        XCTAssertEqual(items.map(\.bpm), web.strokes.map(\.bpm))
        XCTAssertEqual(items.map(\.isMarked), web.strokes.map(\.marked))
        XCTAssertEqual(items.map(\.isCorrected), web.strokes.map(\.corrected))
        XCTAssertEqual(items.filter(\.isAdded).map(\.id), ["mine"])
        XCTAssertFalse(items.contains(where: \.isToRecord), "there is no film to look at")
        XCTAssertEqual(SessionRows(bundle).places.count, web.strokes.filter { $0.x != nil }.count)
        XCTAssertTrue(SessionRows(bundle).isUnverified)

        let curves = await library.curves(bundle)
        XCTAssertEqual(curves?.byStroke["s1"]?.curve, web.strokes.first { $0.id == "s1" }?.curve)
        XCTAssertEqual(curves?.byStroke["s1"]?.path.wrist, web.strokes.first { $0.id == "s1" }?.wrist)
        XCTAssertEqual(bundle.swingPlace, .wrist)
        XCTAssertEqual(bundle.copy.flatMap { PlayTimeline($0) }?.plays.map { [$0.start, $0.end] }, [[7, 18]])

        for hrMax in [nil, 185] {
            let (here, there) = (await HealthLog(library: library).health(of: "one", hrMax: hrMax), await HealthLog(library: SessionLibrary(own: original, copies: copies)).health(of: "one", hrMax: hrMax))
            XCTAssertNotNil(here)
            XCTAssertEqual(here, there)
        }
    }

    /// The card of a copy, and no folder among the recordings.
    func testACopyIsListedByItsDateAndHiddenByItsRecording() async throws {
        try await keep(record())
        try await repository.create(SessionInfo(sessionID: "two", playerID: "p", racketHand: .right, watchWrist: .right, startedAt: "2026-01-03T08:00:00Z"))
        var cards = try await SessionCard.all(in: library)
        XCTAssertEqual(cards.map(\.id), ["two", "one"])
        XCTAssertEqual(cards.map(\.isCopy), [false, true])
        XCTAssertEqual(cards[1].strokeCount, 9)
        XCTAssertEqual(cards[1].sources.missing, ["Từ web"])
        XCTAssertFalse(repository.exists("one"))
        let sessions = try await repository.sessions()
        XCTAssertEqual(sessions.map(\.sessionID), ["two"])

        // Also while the recording has no strokes yet: it may have a film.
        try await repository.create(SessionInfo(sessionID: "one", playerID: "p", racketHand: .right, watchWrist: .right, startedAt: "2026-01-02T08:00:00Z"))
        cards = try await SessionCard.all(in: library)
        XCTAssertEqual(cards.map(\.isCopy), [false, false])
    }

    func testACopyIsNeverWrittenTo() async throws {
        try await keep(record())
        let repository = repository
        let writes: [() async throws -> Void] = [
            { _ = try await repository.saveLabel(StrokeLabel(eventID: "s1", tWatch: 15, kind: .forehand, author: "player"), session: "one") },
            { _ = try await repository.removeLabel("s1", session: "one") },
            { _ = try await repository.saveOutcome(.in, eventID: "s1", tWatch: 15, session: "one") },
        ]
        for write in writes {
            do {
                try await write()
                XCTFail("written")
            } catch {}
        }
        XCTAssertFalse(repository.exists("one"))
    }

    func testAnotherFormOfARowIsRememberedAndNotShown() async throws {
        let web = try await record()
        var json = try JSONSerialization.jsonObject(with: JSONEncoder().encode(web)) as! [String: Any]
        func row(_ data: [String: Any]) throws -> CloudSession {
            try JSONDecoder().decode(CloudSession.self, from: JSONSerialization.data(withJSONObject: ["hash": "h", "data": data]))
        }
        var strokes = json["strokes"] as! [[String: Any]]
        strokes[0]["kind"] = "lob"
        let strange = json.merging(["strokes": strokes]) { $1 }, other = json.merging(["session_id": "two"]) { $1 }
        json["racket_hand"] = nil
        try await copies.belong(to: "user-a")
        for data in [strange, other, json, [:]] {
            try await copies.save(row(data), as: "one")
            let (session, unread, needs) = (await copies.session("one"), await copies.unread, await copies.needs("one", hash: "h"))
            XCTAssertNil(session)
            XCTAssertEqual(unread, 1)
            XCTAssertFalse(needs, "it would say the same")
        }
        let (changed, updated) = (await copies.needs("one", hash: "other"), await CopyStore(folder: folder, build: "2").needs("one", hash: "h"))
        XCTAssertTrue(changed)
        XCTAssertTrue(updated, "a newer app may read it")

        // Played by a page, not by the player.
        try await copies.save(row(strange.merging(["synthetic": true]) { $1 }), as: "one")
        let (all, unread, needs) = (await copies.all(), await copies.unread, await CopyStore(folder: folder, build: "2").needs("one", hash: "h"))
        XCTAssertTrue(all.isEmpty)
        XCTAssertEqual(unread, 0)
        XCTAssertFalse(needs)
    }

    func testAnIdCannotLeaveTheFolder() async throws {
        let web = try await record()
        try await copies.belong(to: "user-a")
        for id in ["", "..", "../x", "a/b", "a.b", "ả"] {
            do {
                try await copies.save(row(web), as: id)
                XCTFail(id)
            } catch {}
        }
        XCTAssertEqual(try FileManager.default.contentsOfDirectory(atPath: folder.path), ["owner.json"])
    }

    /// The app was closed between the two files.
    func testAHalfWrittenCopyIsFetchedAgain() async throws {
        try await keep(record())
        try FileManager.default.removeItem(at: folder.appendingPathComponent("one/copy.json"))
        let next = CopyStore(folder: folder)
        let (all, needs) = (await next.all(), await next.needs("one", hash: "h"))
        XCTAssertTrue(all.isEmpty)
        XCTAssertTrue(needs)
    }

    func testCopiesOutliveTheAppAndBelongToOneAccount() async throws {
        try await keep(record())
        let edit = StrokeEdit(sessionID: "one", strokeID: "s2", field: "outcome", value: "in", was: "net", tS: 20, editID: "e", updatedAt: "2026-01-03T08:00:00Z")
        let isLaid = try await copies.lay([edit], keeping: [])
        XCTAssertTrue(isLaid)
        let next = CopyStore(folder: folder)
        let outcome = await next.session("one")?.strokes.first { $0.id == "s2" }?.outcome
        XCTAssertEqual(outcome, .in)
        let (before, after) = (await next.version("one"), await copies.version("one"))
        XCTAssertEqual(before, after)

        // Once its row is fetched anew the edit is in it. Until then it stays.
        var isChanged = try await next.lay([], keeping: ["one"])
        XCTAssertFalse(isChanged)
        isChanged = try await next.lay([], keeping: [])
        XCTAssertTrue(isChanged)
        let plain = await next.session("one")?.strokes.first { $0.id == "s2" }?.outcome
        XCTAssertEqual(plain, .net)

        try await next.belong(to: "user-a")
        var ids = await next.ids
        XCTAssertEqual(ids, ["one"])
        try await next.belong(to: "user-b")
        ids = await next.ids
        XCTAssertEqual(ids, [])
        XCTAssertEqual(try FileManager.default.contentsOfDirectory(atPath: folder.path), ["owner.json"])
        try await next.clear()
        XCTAssertFalse(FileManager.default.fileExists(atPath: folder.path))
    }

    /// The screens count the copies; what is sent about the account rests on the recordings alone.
    func testCopiesCountInTheAnswersOfThisPhoneOnly() async throws {
        let original = SessionRepository(sessions: SessionFixture.temporary(), work: SessionFixture.temporary())
        _ = try await record("two", into: repository)
        let source = WebAnswersSource(repository: repository, trials: [])
        let (before, sent) = (await SessionRows.all(in: library), try await source.answers(of: ["two"]))
        try await keep(record("one", into: original))
        let after = await SessionRows.all(in: library)
        XCTAssertEqual([before.count, after.count], [1, 2])
        XCTAssertEqual(SessionRows.miss(after).report.available, 2 * SessionRows.miss(before).report.available)
        let still = try await source.answers(of: ["two", "one"])
        XCTAssertEqual(sent, still)
    }

    /// The screen of a copy: all the numbers, nothing to change.
    @MainActor
    func testACopyCanOnlyBeLookedAt() async throws {
        let support = SessionFixture.temporary()
        let app = AppModel(repository: repository, support: support)
        try await app.library.copies.belong(to: "user-a")
        try await app.library.copies.save(row(record()), as: "one")
        await app.reload()
        let model = ReviewModel(app: app, sessionID: "one")
        await model.load()
        XCTAssertTrue(model.isReadOnly)
        XCTAssertNil(model.story)
        XCTAssertNil(model.videoURL)
        XCTAssertEqual(model.partners, [])
        XCTAssertEqual(SessionAction.all(model.items), [])
        let rows = await app.allRows()
        XCTAssertNil(NextTask(cards: app.sessions ?? [], states: [:], rows: rows))

        let item = try XCTUnwrap(model.item("s1"))
        let curve = await model.curve(of: item)
        XCTAssertEqual(curve.span, -1...1)
        XCTAssertEqual(curve.points.map(\.dps), (0..<101).map { Double($0 * 9) })
        XCTAssertEqual(try XCTUnwrap(curve.points.last).time, 1, accuracy: 1e-9)
        XCTAssertEqual(curve.strokes.map(\.id), ["s1"])

        let before = model.items
        let changes = [await model.setOutcome(.in, for: item), await model.setKind(.backhand, for: [item]), await model.reject(item), await model.useGuess(for: item),
                       await model.add(at: 3, kind: .forehand), await model.setHands(racket: .left, watch: .left)]
        XCTAssertEqual(changes, Array(repeating: false, count: 6))
        XCTAssertEqual(model.items, before)
        XCTAssertNil(model.error)
        XCTAssertFalse(repository.exists("one"))

        await app.remove(try XCTUnwrap(app.sessions?.first))
        XCTAssertEqual(app.sessions?.count, 0)
        XCTAssertEqual(app.cloud.shelf, .init(hidden: 1))
        XCTAssertNil(app.error)
    }
}
