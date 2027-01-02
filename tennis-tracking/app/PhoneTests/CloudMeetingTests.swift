import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// A recording and a row of the web that are the same session, and two phones that both have the recording.
@MainActor
final class CloudMeetingTests: XCTestCase {
    private var server = FakeServer()
    private func phone() -> CloudPhone { CloudPhone(server) }

    private func row(_ id: String = "one") throws -> WebSession {
        let data = try XCTUnwrap(server.rows["session user-a \(id)"]?["data"])
        return try JSONDecoder().decode(WebSession.self, from: JSONSerialization.data(withJSONObject: data))
    }

    private func outcomes(_ phone: CloudPhone, _ id: String = "one") async throws -> [ShotOutcome?] { try await phone.repository.bundle(id).rows.map(\.outcome) }
    private func set(_ outcome: ShotOutcome?, _ stroke: Int, on phone: CloudPhone) async throws {
        _ = try await phone.repository.saveOutcome(outcome, eventID: "one-\(stroke)", tWatch: 10 + Double(stroke) * 5, session: "one")
    }

    /// The Watch sends a session again to a new phone, whose analysis gives the strokes other ids.
    private func addAgain(to phone: CloudPhone, late: Double = 0) async throws {
        var info = SessionInfo(sessionID: "one", playerID: "p", racketHand: .right, watchWrist: .right)
        info.startedAt = "2026-01-01T08:00:00Z"
        try await phone.repository.create(info)
        let strokes = (0..<10).map { StrokeEvent(eventID: "new-\($0)", tWatch: 10 + Double($0) * 5 + ($0 == 0 ? 0 : late), tVideo: nil, peakDPS: 900, kind: .forehand, confidence: 0.9) }
        try await phone.repository.write(StrokeFile(modelVersion: "m", strokes: strokes), SessionStore.File.strokes, session: "one")
    }

    /// Ten strokes: three the player named, five with a result, and one they added.
    private func fill(hasFilm: Bool = false) async throws -> CloudPhone {
        let old = phone()
        try await old.add("one", strokes: 10)
        try await old.repository.updateInfo("one") { $0.drill = "Rally" }
        let labels = (1...3).map { StrokeLabel(eventID: "one-\($0)", tWatch: 10 + Double($0) * 5, kind: .backhand, author: "player") }
        _ = try await old.repository.saveLabels(labels + [StrokeLabel(eventID: "mine", tWatch: 32.5, kind: .overhead, author: "player")], session: "one")
        _ = try await old.repository.saveOutcomes(.net, (4...8).map { ("one-\($0)", 10 + Double($0) * 5) }, session: "one")
        if hasFilm {
            try await old.repository.write(FilmRecord(device: .iPhone(id: "f", model: nil, os: nil, videoHeight: 1080, frameRate: 60, audioRate: nil), keeps: .all, fromT: 1000, toT: 1060),
                                           SessionStore.File.film, session: "one")
        }
        try await old.signIn()
        return old
    }

    private func checkTaken(_ phone: CloudPhone, line: UInt = #line) async throws {
        let bundle = try await phone.repository.bundle("one"), rows = bundle.rows
        XCTAssertEqual(rows.count, 11, line: line)
        XCTAssertEqual(rows.filter { $0.kind == .backhand }.map(\.eventID), ["new-1", "new-2", "new-3"], line: line)
        XCTAssertEqual(rows.filter { $0.kind == .overhead }.count, 1, line: line)
        XCTAssertEqual(rows.filter { $0.outcome == .net }.map(\.eventID), (4...8).map { "new-\($0)" }, line: line)
        XCTAssertEqual(bundle.info.drill, "Rally", line: line)
        XCTAssertEqual(bundle.work.edits, [:], "these were no edits of the server", line: line)
        XCTAssertEqual(bundle.work.clashes, [], line: line)
    }

    // MARK: A recording that arrives again

    func testARecordingTakesOverWhatItsCopySays() async throws {
        _ = try await fill()
        let new = phone()
        try await new.signIn()
        XCTAssertEqual(new.center.shelf.shown, 1)
        try await addAgain(to: new, late: 0.1)
        server.clearLog()
        await new.center.syncNow()
        try await checkTaken(new)
        XCTAssertFalse(server.requests.contains { $0.url.path == "/rest/v1/sessions" && $0.url.query?.contains("data") == true }, "the copy is still what the web has")
        let left = await new.copies.ids
        XCTAssertEqual(left, [])
        XCTAssertEqual(new.center.standings, ["one": .online])
        XCTAssertEqual(try row().strokes.filter { $0.outcome == .net }.count, 5)
        XCTAssertEqual(try row().strokes.filter(\.corrected).count, 4)
    }

    /// The copy was fetched before the last change.
    func testAnOldCopyIsNotTakenForTheRow() async throws {
        let (first, second) = (phone(), phone())
        try await first.add("one")
        try await set(.net, 0, on: first)
        try await first.signIn()
        try await second.signIn()
        try await set(.in, 0, on: first)
        await first.center.syncNow()
        try await second.add("one")
        await second.center.syncNow()
        try await check(second, [.in, nil, nil])
        let left = await second.copies.ids
        XCTAssertEqual(left, [])
    }

    /// Without a copy in between: it reads the row before it writes over it.
    func testAStrangeRowIsReadBeforeItIsReplaced() async throws {
        _ = try await fill()
        let new = phone()
        try await addAgain(to: new, late: 0.1)
        try await new.signIn()
        try await checkTaken(new)
        XCTAssertEqual(try row().strokes.first?.id, "new-0")
        XCTAssertEqual(try row().strokes.filter { $0.outcome == .net }.count, 5)
        XCTAssertGreaterThan(new.news, 0)
    }

    /// The places come from the film, which the new phone does not have.
    func testARowWithAFilmIsNotReplacedByARecordingWithoutOne() async throws {
        _ = try await fill(hasFilm: true)
        let before = server.rows["session user-a one"]?["hash"] as? String, answers = server.rows["answers user-a"]?["hash"] as? String
        let new = phone()
        try await addAgain(to: new)
        server.clearLog()
        try await new.signIn()
        XCTAssertEqual(new.center.standings, ["one": .fuller])
        XCTAssertEqual(new.center.mark("one"), .fuller)
        try await checkTaken(new)
        XCTAssertEqual(server.uploads, 0)
        XCTAssertEqual(server.rows["session user-a one"]?["hash"] as? String, before)
        XCTAssertEqual(server.rows["answers user-a"]?["hash"] as? String, answers)
        // A change does not bring it over either, and it is not read again and again.
        _ = try await new.repository.saveOutcome(.in, eventID: "new-9", tWatch: 55, session: "one")
        await new.center.syncNow()
        XCTAssertEqual(new.center.standings, ["one": .fuller])
        XCTAssertEqual(server.uploads, 0)
        server.clearLog()
        await new.center.syncNow()
        XCTAssertFalse(server.requests.contains { $0.url.query?.contains("data") == true })

        await new.center.restore("one")
        XCTAssertEqual(server.uploads, 1)
        XCTAssertEqual(new.center.standings, ["one": .online])
        XCTAssertNil(try row().filmS)
        XCTAssertEqual(try row().strokes.filter { $0.outcome != nil }.count, 6)
    }

    func testARowNobodyHereCanReadStays() async throws {
        server.setSession("one", ["strokes": "other"], hash: "strange")
        let phone = phone()
        try await phone.add("one")
        try await phone.signIn()
        XCTAssertEqual(phone.center.standings, ["one": .fuller])
        XCTAssertEqual(server.rows["session user-a one"]?["hash"] as? String, "strange")
        // Deleted there, it is as with any other.
        server.deleteSession("one", of: "user-a")
        await phone.center.syncNow()
        XCTAssertEqual(phone.center.standings, ["one": .removed])
    }

    /// The row arrived, the answer did not. What the player takes back since does not return.
    func testItsOwnRowIsNoStranger() async throws {
        let phone = phone()
        try await phone.add("one")
        try await phone.signIn()
        try await set(.net, 0, on: phone)
        // The server writes the row and the phone never hears of it.
        let bundle = try await phone.repository.webSession(phone.repository.bundle("one"))
        let data = try CloudData(XCTUnwrap(bundle)), json = try JSONSerialization.jsonObject(with: data.json) as! [String: Any]
        let server = server, once = Once()
        server.onRequest = {
            guard $0.method == "PATCH", $0.url.path == "/rest/v1/sessions", once.isFirst() else { return }
            server.setSession("one", json, hash: data.hash)
            server.answer(.failure(URLError(.timedOut)))
        }
        await phone.center.syncNow()
        XCTAssertEqual(phone.center.activity, .failed(.offline))
        try await set(nil, 0, on: phone)
        await phone.center.syncNow()
        let here = try await outcomes(phone)
        XCTAssertEqual(here, [nil, nil, nil])
        XCTAssertNil(try row().strokes[0].outcome)
    }

    // MARK: Two phones with the recording

    /// Both have the recording, and the first has scored a stroke.
    private func pair(_ outcome: ShotOutcome?) async throws -> (CloudPhone, CloudPhone) {
        let (first, second) = (phone(), phone())
        try await first.add("one")
        if let outcome { try await set(outcome, 0, on: first) }
        try await first.signIn()
        try await second.add("one")
        try await second.signIn()
        return (first, second)
    }

    private func check(_ phone: CloudPhone, _ expected: [ShotOutcome?], clashes: [[String?]] = [], line: UInt = #line) async throws {
        let here = try await outcomes(phone), asked = try await phone.repository.work("one").clashes
        XCTAssertEqual(here, expected, line: line)
        XCTAssertEqual(asked.map { [$0.here, $0.web] }, clashes, line: line)
    }

    /// Changed, cleared or rejected on one phone: the other one, which has not touched the stroke, never brings the old value back.
    func testWhatWasChangedOnOnePhoneHoldsOnTheOther() async throws {
        for new in [ShotOutcome.in, nil] {
            let (first, second) = try await pair(.net)
            try await check(second, [.net, nil, nil])
            try await set(new, 0, on: first)
            await first.center.syncNow()
            await second.center.syncNow()
            try await check(second, [new, nil, nil])
            try await set(.out, 2, on: second)
            await second.center.syncNow()
            await first.center.syncNow()
            for phone in [first, second] { try await check(phone, [new, nil, .out]) }
            XCTAssertEqual(try row().strokes.map(\.outcome), [new, nil, .out])
            server = FakeServer()
        }
    }

    func testARejectedStrokeStaysAwayOnBothPhones() async throws {
        let (first, second) = try await pair(nil)
        _ = try await first.repository.saveLabel(StrokeLabel(eventID: "one-1", tWatch: 15, kind: .none, deleted: true, author: "player"), session: "one")
        await first.center.syncNow()
        try await set(.out, 2, on: second)
        for phone in [second, first] {
            await phone.center.syncNow()
            try await check(phone, [nil, .out])
        }
        XCTAssertEqual(try row().strokes.count, 2)
        // A third one, which has never heard of the session.
        let third = phone()
        try await third.add("one")
        try await third.signIn()
        try await check(third, [nil, .out])
        // A stroke after all.
        _ = try await third.repository.removeLabel("one-1", session: "one")
        for phone in [third, first] { await phone.center.syncNow() }
        try await check(first, [nil, nil, .out])
    }

    /// The phone was restored from a backup that is older than the last change.
    func testABackupGivesWayToTheWeb() async throws {
        for hasAgreement in [true, false] {
            let old = phone(), restored = phone()
            try await old.add("one")
            try await set(.net, 0, on: old)
            try await old.signIn()
            let told = try await old.repository.work("one").told
            try await restored.add("one")
            try await set(.net, 0, on: restored)
            if hasAgreement { try await restored.repository.updateWork("one") { $0.told = told } }
            try await set(.in, 0, on: old)
            await old.center.syncNow()
            try await restored.signIn()
            // Nobody knows which one is newer: that is asked, not settled in silence.
            try await check(restored, [hasAgreement ? .in : .net, nil, nil], clashes: hasAgreement ? [] : [["net", "in"]])
            server = FakeServer()
        }
    }

    /// The folder is gone without the delete button, and comes back from the Watch or from a backup with less in it than the phone had agreed on.
    /// What is missing was not taken back by the player.
    func testALostFolderTakesNothingAway() async throws {
        for (isNoticed, comesFromWatch) in [(false, true), (true, true), (true, false)] {
            let phone = try await fill(), name = "\(isNoticed) \(comesFromWatch)"
            let words = try row().words, folder = phone.repository.folder("one"), kept = SessionFixture.temporary()
            try FileManager.default.moveItem(at: folder, to: kept)
            if isNoticed { await phone.center.syncNow() }
            if comesFromWatch { try await addAgain(to: phone) } else {
                for file in [SessionStore.File.labels, SessionStore.File.outcomes] { try FileManager.default.removeItem(at: kept.appendingPathComponent(file)) }
                try FileManager.default.moveItem(at: kept, to: folder)
            }
            await phone.center.syncNow()
            XCTAssertEqual(try row().words.map { [$0.kind, $0.outcome] }, words.map { [$0.kind, $0.outcome] }, name)
            let bundle = try await phone.repository.bundle("one")
            XCTAssertEqual(bundle.rows.filter { $0.outcome == .net }.count, 5, name)
            XCTAssertEqual(bundle.rows.filter { $0.kind == .backhand }.count, 3, name)
            XCTAssertEqual(bundle.work.clashes, [], name)
            server = FakeServer()
        }
    }

    /// The session was deleted on the web page, and a phone that had not heard of the last result sent it again.
    func testARowThatIsBackTakesNothingAway() async throws {
        let (first, second) = try await pair(nil)
        try await set(.net, 0, on: first)
        await first.center.syncNow()
        server.deleteSession("one", of: "user-a")
        for phone in [first, second] { await phone.center.syncNow() }
        await second.center.restore("one")
        await first.center.syncNow()
        try await check(first, [.net, nil, nil])
        XCTAssertEqual(try row().strokes.map(\.outcome), [.net, nil, nil])
    }

    /// Each phone finds a stroke that the other one misses, and the player says that both are none.
    func testRejectedStrokesOfOnePhoneAreNotSentForEver() async throws {
        let (first, second) = (phone(), phone())
        try await first.add("one", strokes: 3)
        try await second.add("one", strokes: 2)
        let other = StrokeEvent(eventID: "other", tWatch: 32, tVideo: nil, peakDPS: 900, kind: .forehand, confidence: 0.9)
        try await second.repository.write(StrokeFile(modelVersion: "m", strokes: second.repository.bundle("one").events + [other]), SessionStore.File.strokes, session: "one")
        for (phone, id, t) in [(first, "one-2", 20.0), (second, "other", 32)] {
            _ = try await phone.repository.saveLabel(StrokeLabel(eventID: id, tWatch: t, kind: .none, deleted: true, author: "player"), session: "one")
            try await phone.signIn()
        }
        for _ in 0..<2 { for phone in [first, second] { await phone.center.syncNow() } }
        server.clearLog()
        for _ in 0..<3 { for phone in [first, second] { await phone.center.syncNow() } }
        XCTAssertEqual(server.uploads, 0)
        for phone in [first, second] {
            try await check(phone, [nil, nil])
            XCTAssertEqual(phone.center.standings, ["one": .online])
        }
    }

    func testTwoPhonesKeepWhatEachOfThemSaid() async throws {
        let first = phone(), second = phone()
        for phone in [first, second] {
            try await phone.add("one")
            try await phone.signIn()
        }
        try await set(.net, 0, on: first)
        try await set(.out, 1, on: second)
        for _ in 0..<2 { for phone in [first, second] { await phone.center.syncNow() } }
        for phone in [first, second] {
            let here = try await outcomes(phone)
            XCTAssertEqual(here, [.net, .out, nil])
            XCTAssertEqual(phone.center.standings, ["one": .online])
        }
        XCTAssertEqual(try row().strokes.map(\.outcome), [.net, .out, nil])
        // And then it is quiet.
        server.clearLog()
        for _ in 0..<2 { for phone in [first, second] { await phone.center.syncNow() } }
        XCTAssertEqual(server.uploads, 0)
        XCTAssertFalse(server.requests.contains { $0.url.query?.contains("data") == true })
    }

    /// Its row arrived and the answer did not. When another phone has passed it on, the phone still knows its own word.
    func testWhatWasClearedAfterALostAnswerStaysCleared() async throws {
        let (first, second) = try await pair(nil)
        try await set(.net, 0, on: first)
        server.losesAnswer = { $0.method == "PATCH" && $0.url.path == "/rest/v1/sessions" }
        await first.center.syncNow()
        server.losesAnswer = nil
        try await set(.out, 2, on: second)
        await second.center.syncNow()
        try await set(nil, 0, on: first)
        for phone in [first, second] { await phone.center.syncNow() }
        for phone in [first, second] { try await check(phone, [nil, nil, .out]) }
    }

    /// The other one writes after this one has asked what the server has.
    func testAWriteInBetweenLosesNothing() async throws {
        let first = phone(), second = phone()
        for phone in [first, second] {
            try await phone.add("one")
            try await phone.signIn()
        }
        try await set(.net, 0, on: first)
        try await set(.out, 1, on: second)
        let once = Once(), other = second.center!
        server.onRequest = { if $0.method == "PATCH", $0.url.path == "/rest/v1/sessions", once.isFirst() { await other.syncNow() } }
        await first.center.syncNow()
        XCTAssertEqual(try row().strokes.map(\.outcome), [.net, .out, nil])
        XCTAssertEqual(first.center.activity, .idle)
        await second.center.syncNow()
        let here = try await outcomes(second)
        XCTAssertEqual(here, [.net, .out, nil])
    }

    /// Another phone that writes every time: this one gives up for now and deletes nothing.
    func testAnEndlessRaceIsLeftForLater() async throws {
        let phone = phone()
        try await phone.add("one")
        try await phone.signIn()
        try await set(.net, 0, on: phone)
        let json = server.rows["session user-a one"]!["data"] as! [String: Any], server = server
        server.onRequest = { if $0.method == "PATCH" { server.setSession("one", json, hash: UUID().uuidString) } }
        server.clearLog()
        await phone.center.syncNow()
        XCTAssertEqual(server.uploads, 3)
        XCTAssertEqual(phone.center.activity, .failed(.sessionChanged))
        XCTAssertEqual(phone.center.standings, ["one": .waiting])
        server.onRequest = nil
        await phone.center.syncNow()
        XCTAssertEqual(try row().strokes[0].outcome, .net)
    }

    /// Different answers about one stroke: each phone keeps its own, and says so.
    func testADifferenceIsKeptAndShown() async throws {
        let first = phone(), second = phone()
        for phone in [first, second] {
            try await phone.add("one")
            try await phone.signIn()
        }
        try await set(.net, 0, on: first)
        await first.center.syncNow()
        try await set(.out, 0, on: second)
        await second.center.syncNow()
        let here = try await outcomes(second)
        XCTAssertEqual(here, [.out, nil, nil])
        var clashes = try await second.repository.work("one").clashes
        XCTAssertEqual(clashes.map { [$0.strokeID, $0.field, $0.here, $0.web] }, [["one-0", "outcome", "out", "net"]])
        XCTAssertEqual(clashes.map(\.tookWeb), [false])
        // Saying it once more settles it.
        try await set(.out, 0, on: second)
        clashes = try await second.repository.work("one").clashes
        XCTAssertEqual(clashes, [])
    }
}
