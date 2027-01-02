import Foundation
import TennisCore
import XCTest
@testable import PhoneLogic

/// Against the real Auth and PostgREST: `backend/test/run.py <folder> --serve` prints the url and the key that go into
/// TENNIS_CLOUD_URL and TENNIS_CLOUD_KEY.
@MainActor
final class LiveCloudTests: XCTestCase {
    private struct Row: Decodable { let session_id: String; let hash: String }

    func testAnAccountFromTheFirstDayToTheLast() async throws {
        let environment = ProcessInfo.processInfo.environment
        guard let url = environment["TENNIS_CLOUD_URL"], let key = environment["TENNIS_CLOUD_KEY"] else { throw XCTSkip("no server") }
        let repository = SessionRepository(sessions: SessionFixture.temporary(), work: SessionFixture.temporary())
        let client = CloudClient(config: CloudConfig(url: url, key: key), http: NetworkHTTP(), store: MemoryTokens())
        let center = CloudCenter(client: client, repository: repository, copies: CopyStore(folder: SessionFixture.temporary()), ledger: SessionFixture.temporary())
        center.surroundings = .init(answers: { WebAnswersSource(repository: repository, trials: [], hrMax: 185) })
        await center.start()

        let ids = [UUID(), UUID()].map { $0.uuidString.lowercased() }
        for id in ids {
            try await Self.add(id, to: repository)
        }

        // Signing up, with the sign that a query would lose.
        let email = "live+\(UUID().uuidString.lowercased().prefix(8))@example.com"
        guard case .signedIn(let account) = try await client.signUp(email: email, password: "first-pass-1") else { return XCTFail("the server wants a confirmation") }
        XCTAssertEqual(account.email, email)
        await center.signedIn(account)
        await center.setAutomatic(false)
        await center.agree()
        await center.setAutomatic(false)
        await center.syncNow()
        XCTAssertEqual(center.activity, .idle)
        XCTAssertEqual(center.standings, [ids[0]: .online, ids[1]: .online])

        func rows() async throws -> [String: String] {
            let data = try await client.call("GET", "/rest/v1/sessions", query: [.init(name: "select", value: "session_id,hash")], as: account.userID)
            return Dictionary(uniqueKeysWithValues: try JSONDecoder().decode([Row].self, from: data).map { ($0.session_id, $0.hash) })
        }
        let first = try await rows()
        XCTAssertEqual(first, center.ledger.sessions.mapValues { $0.hash ?? "" })

        // A second phone without a heart rate keeps the one of the first.
        let (newer, twin) = try await Self.phone(url, key)
        let third = UUID().uuidString.lowercased()
        try await Self.add(third, to: newer)
        await twin.signedIn(try await twin.client!.signIn(email: email, password: "first-pass-1"))
        await twin.agree()
        await twin.setAutomatic(false)
        await twin.syncNow()
        XCTAssertEqual(twin.activity, .idle)
        let shared = try await client.answers(as: account.userID)
        XCTAssertEqual(shared?.data?.hrMaxBpm, 185)
        XCTAssertEqual(shared?.hash, twin.ledger.answers[account.userID]?.hash)
        let (late, new) = (try await client.replaceAnswers("0000000000000000", with: CloudData(["a": 1]), as: account.userID),
                           try await client.replaceAnswers(nil, with: CloudData(["a": 1]), as: account.userID))
        XCTAssertFalse(late || new, "written only over the row that was read")
        try await newer.delete(third)
        await twin.syncNow()

        // Deleted on the web page: a phone that remembers nothing leaves it there, until it is asked to send it.
        try await client.delete(session: ids[1], as: account.userID)
        let fresh = CloudCenter(client: twin.client!, repository: repository, copies: CopyStore(folder: SessionFixture.temporary()), ledger: SessionFixture.temporary())
        fresh.surroundings = center.surroundings
        let tokens = try await twin.client!.login()
        await fresh.start()
        await twin.client!.keep(tokens!)
        await fresh.signedIn(account)
        await fresh.agree()
        await fresh.setAutomatic(false)
        await fresh.syncNow()
        XCTAssertEqual(fresh.standings, [ids[0]: .online, ids[1]: .removed])
        await fresh.restore(ids[1])
        XCTAssertEqual(fresh.standings, [ids[0]: .online, ids[1]: .online])
        let marks = try await client.removedIDs(as: account.userID)
        XCTAssertEqual(marks, [], "the deleted one of the other phone left none either")

        // A result changes one row, a deleted session takes its own away.
        _ = try await repository.saveOutcome(.net, eventID: "\(ids[0])-0", tWatch: 10, session: ids[0])
        try await repository.delete(ids[1])
        await center.syncNow()
        let second = try await rows()
        XCTAssertEqual(Array(second.keys), [ids[0]])
        XCTAssertNotEqual(second[ids[0]], first[ids[0]])
        let isThere = try await client.change(session: ids[1], from: first[ids[1]]!, startedAt: "2026-01-01T08:00:00Z", CloudData(["a": 1]), as: account.userID)
        XCTAssertFalse(isThere, "a change does not bring back what was deleted")

        // Refusals, in the words of the server.
        await refused("invalid_credentials") { try await client.changePassword(from: "guess", to: "second-pass-2", of: account) }
        await refused("weak_password") { try await client.changePassword(from: "first-pass-1", to: "12", of: account) }
        await refused("same_password") { try await client.changePassword(from: "first-pass-1", to: "first-pass-1", of: account) }
        await refused("user_already_exists") { _ = try await client.signUp(email: email, password: "first-pass-1") }
        try await client.changePassword(from: "first-pass-1", to: "second-pass-2", of: account)
        try await client.recover(email: email)

        await center.signOut()
        let again = try await client.signIn(email: email, password: "second-pass-2")
        XCTAssertEqual(again.userID, account.userID)
        await center.signedIn(again)

        // Another phone deletes the account; the token of this one still looks good.
        let other = CloudClient(config: CloudConfig(url: url, key: key), http: NetworkHTTP(), store: MemoryTokens())
        _ = try await other.signIn(email: email, password: "second-pass-2")
        try await other.deleteAccount(account.userID)
        // Until the token runs out, only a new row tells that its user is gone.
        try await Self.add(UUID().uuidString.lowercased(), to: repository)
        await center.syncNow()
        XCTAssertTrue(center.hasLostLogin)
    }

    /// Corrected on the web page, taken by the phone with the recording, looked at on another one.
    func testACorrectionGoesRoundAndASessionComesAsACopy() async throws {
        let environment = ProcessInfo.processInfo.environment
        guard let url = environment["TENNIS_CLOUD_URL"], let key = environment["TENNIS_CLOUD_KEY"] else { throw XCTSkip("no server") }
        let (repository, center) = try await Self.phone(url, key)
        let id = UUID().uuidString.lowercased(), email = "live-\(UUID().uuidString.lowercased().prefix(8))@example.com"
        try await Self.add(id, to: repository)
        guard case .signedIn(let account) = try await center.client!.signUp(email: email, password: "first-pass-1") else { return XCTFail("the server wants a confirmation") }
        await center.signedIn(account)
        await center.agree()
        await center.setAutomatic(false)
        await center.syncNow()

        let folder = SessionFixture.temporary()
        let (_, other) = try await Self.phone(url, key, copies: folder)
        await other.signedIn(try await other.client!.signIn(email: email, password: "first-pass-1"))
        await other.setAutomatic(false)
        await other.syncNow()
        XCTAssertEqual(other.activity, .idle)
        XCTAssertEqual(other.shelf, .init(shown: 1))
        func copied() async -> WebStroke? { await CopyStore(folder: folder).session(id)?.strokes.first }

        // As the page writes it.
        let edit = #"{"session_id":"\#(id)","stroke_id":"\#(id)-0","field":"outcome","value":"net","was":null,"t_s":0}"#
        _ = try await other.client!.call("POST", "/rest/v1/stroke_edits", query: [.init(name: "on_conflict", value: "user_id,session_id,stroke_id,field")],
                                         headers: ["Prefer": "resolution=merge-duplicates,return=minimal"], body: Data(edit.utf8), as: account.userID)
        await other.syncNow()
        var stroke = await copied()
        XCTAssertEqual(stroke?.outcome, .net, "laid over the copy")
        await center.syncNow()
        XCTAssertEqual(center.activity, .idle)
        let bundle = try await repository.bundle(id)
        XCTAssertEqual(bundle.outcomes.map(\.outcome), [.net])
        let waiting = try await center.client!.edits(as: account.userID), row = try await center.client!.session(id, as: account.userID)
        XCTAssertEqual(waiting, [])
        XCTAssertEqual(row?.session?.strokes.first?.outcome, .net)
        await other.syncNow()
        stroke = await copied()
        XCTAssertEqual(stroke?.outcome, .net)

        try await repository.delete(id)
        await center.syncNow()
        await other.syncNow()
        XCTAssertEqual(other.shelf, .init())
        try await center.deleteAccount()
    }

    private static func phone(_ url: String, _ key: String, copies: URL = SessionFixture.temporary()) async throws -> (SessionRepository, CloudCenter) {
        let repository = SessionRepository(sessions: SessionFixture.temporary(), work: SessionFixture.temporary())
        let client = CloudClient(config: CloudConfig(url: url, key: key), http: NetworkHTTP(), store: MemoryTokens())
        let center = CloudCenter(client: client, repository: repository, copies: CopyStore(folder: copies), ledger: SessionFixture.temporary())
        center.surroundings = .init(answers: { WebAnswersSource(repository: repository, trials: []) })
        await center.start()
        return (repository, center)
    }

    private static func add(_ id: String, to repository: SessionRepository) async throws {
        try await repository.create(SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right))
        let stroke = StrokeEvent(eventID: "\(id)-0", tWatch: 10, tVideo: nil, peakDPS: 900, kind: .forehand, confidence: 0.9)
        try await repository.write(StrokeFile(modelVersion: "m", strokes: [stroke]), SessionStore.File.strokes, session: id)
    }

    private func refused(_ code: String, line: UInt = #line, _ work: () async throws -> Void) async {
        do {
            try await work()
            XCTFail("taken", line: line)
        } catch CloudError.refused(_, let got) { XCTAssertEqual(got, code, line: line) } catch { XCTFail("\(error)", line: line) }
    }
}
