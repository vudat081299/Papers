import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// Sessions of the account that come to a phone without their recordings, and what never happens to them on the server.
@MainActor
final class CloudCopyTests: XCTestCase {
    private let server = FakeServer()
    private func phone() -> CloudPhone { CloudPhone(server) }

    /// What changed something on the server.
    private var writes: [String] { server.requests.filter { $0.method != "GET" && $0.url.path.hasPrefix("/rest/") }.map { "\($0.method) \($0.url.lastPathComponent)" } }

    /// `count` sessions of one phone, oldest first: s01, s02…
    @discardableResult
    private func fill(_ count: Int) async throws -> CloudPhone {
        let old = phone()
        for day in 1...count { try await old.add(String(format: "s%02d", day), day: day) }
        try await old.signIn()
        server.clearLog()
        return old
    }

    private func copied(_ phone: CloudPhone) async -> [String] { await phone.copies.all().keys.sorted() }

    func testANewPhoneShowsWhatTheWebHas() async throws {
        try await fill(3)
        let new = phone()
        try await new.signIn()
        let cards = try await SessionCard.all(in: new.library)
        XCTAssertEqual(cards.map(\.id), ["s03", "s02", "s01"])
        XCTAssertTrue(cards.allSatisfy(\.isCopy))
        XCTAssertEqual(new.center.shelf, .init(shown: 3))
        XCTAssertGreaterThan(new.news, 0)
        XCTAssertEqual(writes, [], "a phone with copies alone has nothing to say")
        // Nothing new: nothing is fetched and no screen is read again.
        let news = new.news
        server.clearLog()
        await new.center.syncNow()
        XCTAssertEqual(new.news, news)
        XCTAssertFalse(server.requests.contains { $0.url.query?.contains("data") == true })
    }

    func testTheNewestComeFirstTenAtATime() async throws {
        try await fill(12)
        let new = phone()
        try await new.open()
        await new.center.setAutomatic(false)
        await new.center.syncNow()
        let all = await copied(new)
        XCTAssertEqual(all.count, 12, "asked for, it goes on until nothing is left")
        let fetched = server.requests.filter { $0.url.query?.contains("select=hash,data") == true }.compactMap { URLComponents(url: $0.url, resolvingAgainstBaseURL: false)?.queryItems?.first { $0.name == "session_id" }?.value }
        XCTAssertEqual(fetched.first, "eq.s12")
        XCTAssertEqual(fetched.count, 12)
        XCTAssertEqual(writes, [])
    }

    /// Cut off at the fourth of twelve.
    func testAPassThatIsCutOffKeepsWhatItHas() async throws {
        try await fill(12)
        let new = phone(), server = server
        server.onRequest = { if $0.url.query?.contains("s09") == true { server.answer(.failure(URLError(.timedOut))) } }
        try await new.signIn()
        var all = await copied(new)
        XCTAssertEqual(all, ["s10", "s11", "s12"])
        XCTAssertEqual(new.center.activity, .failed(.offline))
        XCTAssertGreaterThan(new.news, 0, "what came is shown")
        server.onRequest = nil
        await new.center.syncNow()
        all = await copied(new)
        XCTAssertEqual(all.count, 12)
        XCTAssertEqual(server.count("DELETE", "/rest/v1/sessions"), 0)
    }

    /// The list breaks off at its second page: nothing may be taken for deleted.
    func testHalfAListSaysNothing() async throws {
        let old = try await fill(4), new = phone()
        try await new.signIn()
        let (before, server) = (await copied(new), server)
        server.onRequest = { if $0.url.query?.contains("gt.s") == true { server.answer(.failure(URLError(.timedOut))) } }
        server.clearLog()
        for phone in [old, new] { await phone.center.syncNow() }
        XCTAssertEqual(writes, [])
        XCTAssertEqual(old.center.count(.online), 4)
        let after = await copied(new)
        XCTAssertEqual(after, before)
    }

    func testAChangedRowReplacesItsCopy() async throws {
        let old = try await fill(1), new = phone()
        try await new.signIn()
        _ = try await old.repository.saveOutcome(.net, eventID: "s01-0", tWatch: 10, session: "s01")
        await old.center.syncNow()
        await new.center.syncNow()
        let session = await new.copies.session("s01")
        XCTAssertEqual(session?.strokes.map(\.outcome), [.net, nil, nil])
    }

    // MARK: Deleting

    func testWhatIsDeletedOnTheWebLeavesThePhoneWithoutARecording() async throws {
        let old = try await fill(2), new = phone()
        try await new.signIn()
        server.deleteSession("s01", of: "user-a")
        for phone in [old, new] { await phone.center.syncNow() }
        let left = await copied(new)
        XCTAssertEqual(left, ["s02"])
        XCTAssertEqual(old.center.standings["s01"], .removed)
        XCTAssertTrue(old.repository.exists("s01"))
    }

    /// Taken away in the app Files, or lost with a broken disk: nobody deleted it.
    func testAMissingFolderDeletesNothing() async throws {
        let old = try await fill(3)
        try FileManager.default.removeItem(at: old.repository.folder("s01"))
        await old.center.syncNow()
        XCTAssertEqual(server.count("DELETE", "/rest/v1/sessions"), 0)
        XCTAssertNotNil(server.rows["session user-a s01"])
        var left = await copied(old)
        XCTAssertEqual(left, ["s01"])

        // Deleted by the player it goes, once, and does not come back as a copy.
        try await old.repository.delete("s02")
        await old.center.syncNow()
        await old.center.syncNow()
        XCTAssertEqual(server.count("DELETE", "/rest/v1/sessions"), 1)
        left = await copied(old)
        XCTAssertEqual(left, ["s01"])
        let noted = try await old.repository.deletedSessions()
        XCTAssertEqual(noted, [])
    }

    /// The ledger is gone. What the phone deletes then, the server does not hear of; it only stays out of sight.
    func testALostLedgerDeletesNothingOnTheWeb() async throws {
        let old = try await fill(5)
        for id in ["s01", "s02"] { try FileManager.default.removeItem(at: old.repository.folder(id)) }
        try await old.reinstall()
        XCTAssertEqual(server.count("DELETE", "/rest/v1/sessions"), 0)
        XCTAssertEqual(old.center.count(.online), 3)
        var left = await copied(old)
        XCTAssertEqual(left, ["s01", "s02"])

        await old.center.signOut()
        old.ledger = SessionFixture.temporary().appendingPathComponent("cloud.json")
        try await old.repository.delete("s03")
        try await old.signIn()
        XCTAssertEqual(server.count("DELETE", "/rest/v1/sessions"), 0)
        XCTAssertNotNil(server.rows["session user-a s03"])
        left = await copied(old)
        XCTAssertEqual(left, ["s01", "s02"])
        XCTAssertEqual(old.center.shelf.hidden, 1)
    }

    /// After the update that brought the note, the app goes by its older list.
    func testWhatWasDeletedBeforeTheUpdateIsStillKnown() async throws {
        let work = SessionFixture.temporary()
        let repository = SessionRepository(sessions: SessionFixture.temporary(), work: work)
        try await repository.create(SessionInfo(sessionID: "here", playerID: "p", racketHand: .right, watchWrist: .right))
        await repository.rememberDeleted(["gone", "here"])
        var noted = try await repository.deletedSessions()
        XCTAssertEqual(noted, ["gone"])
        await repository.rememberDeleted(["later"])
        noted = try await SessionRepository(sessions: SessionFixture.temporary(), work: work).deletedSessions()
        XCTAssertEqual(noted, ["gone"], "once")
        // The Watch brings it back.
        try await repository.create(SessionInfo(sessionID: "gone", playerID: "p", racketHand: .right, watchWrist: .right))
        noted = try await repository.deletedSessions()
        XCTAssertEqual(noted, [])
    }

    /// Deleted while the phone was locked: until that is written down the session would pass for a lost one.
    func testADeletionThatCannotBeNotedYetIsNotForgotten() async throws {
        let phone = phone(), files = FileManager.default
        let (sessions, work) = (SessionFixture.temporary(), SessionFixture.temporary())
        phone.repository = SessionRepository(sessions: sessions, work: work)
        for id in ["s01", "s02"] { try await phone.add(id) }
        try await phone.signIn()
        // As the app from before deleted it, which noted nothing here.
        try files.removeItem(at: phone.repository.folder("s01"))
        try files.moveItem(at: work, to: work.appendingPathExtension("aside"))
        try Data().write(to: work)
        await phone.repository.rememberDeleted(["s01"])
        await phone.center.syncNow()
        XCTAssertEqual(phone.center.activity, .failed(.unreadable))
        try files.removeItem(at: work)
        try files.moveItem(at: work.appendingPathExtension("aside"), to: work)
        await phone.center.syncNow()
        XCTAssertEqual(server.rows.keys.filter { $0.hasPrefix("session") }, ["session user-a s02"])
        let left = await copied(phone)
        XCTAssertEqual(left, [])
    }

    func testAnUnwantedCopyStaysOnTheWeb() async throws {
        try await fill(2)
        let new = phone()
        try await new.signIn()
        await new.center.hide("s01")
        XCTAssertEqual(new.center.shelf, .init(shown: 1, hidden: 1))
        await new.center.syncNow()
        var left = await copied(new)
        XCTAssertEqual(left, ["s02"])
        XCTAssertNotNil(server.rows["session user-a s01"])
        XCTAssertEqual(writes, [])
        await new.center.showHidden()
        left = await copied(new)
        XCTAssertEqual(left, ["s01", "s02"])
        XCTAssertEqual(new.center.shelf, .init(shown: 2))
    }

    // MARK: Accounts

    func testSigningOutTakesTheCopiesAlongAndLeavesTheRecordings() async throws {
        try await fill(2)
        for isDeletion in [false, true] {
            let new = phone()
            try await new.add("own", day: 9)
            try await new.signIn()
            let before = new.repository.fingerprint("own")
            if isDeletion { try await new.center.deleteAccount() } else { await new.center.signOut() }
            XCTAssertFalse(FileManager.default.fileExists(atPath: new.shelves.path))
            XCTAssertEqual(new.repository.fingerprint("own"), before)
            let cards = try await SessionCard.all(in: new.library)
            XCTAssertEqual(cards.map(\.id), ["own"])
        }
    }

    /// The app comes to the front while the server is told.
    func testNothingIsFetchedAfterSigningOut() async throws {
        try await fill(2)
        let new = phone()
        try await new.signIn()
        server.clearLog()
        await new.center.setAutomatic(true)
        try await eventually("quiet") { self.server.count("GET", "/rest/v1/sessions") > 0 && new.center.activity == .idle }
        let center = new.center!, once = Once()
        server.onRequest = {
            guard $0.url.path == "/auth/v1/logout", once.isFirst() else { return }
            await center.wake()
            try? await Task.sleep(nanoseconds: 200_000_000)
        }
        server.clearLog()
        await center.signOut()
        XCTAssertNil(center.account)
        XCTAssertEqual(server.count("GET", "/rest/v1/sessions"), 0)
        XCTAssertFalse(FileManager.default.fileExists(atPath: new.shelves.path))
    }

    /// Nor is a login lost that was made meanwhile.
    func testSomebodyElseMaySignInWhileTheFirstIsSignedOut() async throws {
        let client = CloudClient(config: .fake, http: server, store: MemoryTokens()), once = Once()
        _ = try await client.signIn(email: "a@example.com", password: "password-a")
        server.onRequest = { if $0.url.path == "/auth/v1/logout", once.isFirst() { _ = try? await client.signIn(email: "b@example.com", password: "password-b") } }
        await client.signOut("user-a")
        let login = try await client.login()
        XCTAssertEqual(login?.userID, "user-b")
    }

    func testALostLoginKeepsTheCopiesUntilSomebodyElseComes() async throws {
        try await fill(2)
        let new = phone()
        try await new.signIn()
        server.endLogins()
        await new.center.syncNow()
        XCTAssertTrue(new.center.hasLostLogin)
        let bundle = try await new.library.bundle("s01")
        XCTAssertEqual(bundle.rows.count, 3)
        // Even when the first pass of the next one fails.
        let server = server
        server.onRequest = { if $0.url.path.hasPrefix("/rest/") { server.answer(.failure(URLError(.timedOut))) } }
        try await new.signIn("b")
        let left = await copied(new)
        XCTAssertEqual(left, [])
    }

    func testBeforeThePlayerAgreesThingsComeAndNothingGoes() async throws {
        try await fill(2)
        let new = phone()
        try await new.add("own", day: 9)
        try await new.open()
        await new.center.setAutomatic(false)
        await new.center.syncNow()
        var all = await copied(new)
        XCTAssertEqual(all, ["s01", "s02"])
        XCTAssertEqual(writes, [])
        XCTAssertNil(new.center.ledger.lastSync)
        // Switched off, nothing is asked at all.
        server.clearLog()
        new.center.changed()
        new.center.wake()
        try await Task.sleep(nanoseconds: 50_000_000)
        XCTAssertEqual(server.requests.count, 0)
        // Agreed while a pass is under way.
        server.onRequest = { _ in try? await Task.sleep(nanoseconds: 5_000_000) }
        async let pass: Void = new.center.syncNow()
        try await eventually("under way") { self.server.requests.count > 0 }
        await new.center.agree()
        await pass
        try await eventually("sent") { new.center.standings["own"] == .online }
        all = await copied(new)
        XCTAssertEqual(all, ["s01", "s02"])
    }

    // MARK: Trouble

    func testAFullPhoneStillSends() async throws {
        try await fill(2)
        let new = phone()
        try await new.add("own", day: 9)
        new.disk.freeBytes = 100_000_000
        try await new.signIn()
        XCTAssertEqual(new.center.standings, ["own": .online])
        XCTAssertEqual(new.center.shelf, .init(unfetched: 2))
        new.disk.freeBytes = 10_000_000_000
        await new.center.syncNow()
        XCTAssertEqual(new.center.shelf, .init(shown: 2))
    }

    func testACopyThatCannotBeWrittenDoesNotHoldBackTheOthers() async throws {
        try await fill(3)
        let new = phone()
        try FileManager.default.createDirectory(at: new.shelves, withIntermediateDirectories: true)
        try TennisJSON.write(["user_id": "user-a"], to: new.shelves.appendingPathComponent("owner.json"))
        // A file where its folder should be.
        try Data([1]).write(to: new.shelves.appendingPathComponent("s02"))
        try await new.signIn()
        let all = await copied(new)
        XCTAssertEqual(all, ["s01", "s03"])
        XCTAssertEqual(new.center.activity, .idle)
    }

    func testAServerWithoutCorrectionsWorksAsBefore() async throws {
        server.hasEdits = false
        try await fill(2)
        let new = phone()
        try await new.add("own", day: 9)
        try await new.signIn()
        XCTAssertEqual(new.center.activity, .idle)
        XCTAssertEqual(new.center.standings, ["own": .online])
        XCTAssertEqual(new.center.shelf, .init(shown: 2))
    }
}
