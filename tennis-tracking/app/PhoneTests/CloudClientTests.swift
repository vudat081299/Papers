import Foundation
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class CloudClientTests: XCTestCase {
    private let server = FakeServer()
    private let store = MemoryTokens()
    private let clock = FakeClock()

    private func makeClient() -> CloudClient {
        let clock = clock
        return CloudClient(config: .fake, http: server, store: store, now: { clock.now })
    }

    private func signedIn() async throws -> CloudClient {
        let client = makeClient()
        _ = try await client.signIn(email: "a@example.com", password: "password-a")
        server.clearLog()
        return client
    }

    private func failure(_ work: () async throws -> Void) async -> CloudError? {
        do { try await work(); return nil } catch { return error as? CloudError }
    }

    func testConfig() {
        XCTAssertNil(CloudConfig.read(Data(#"{"url":"","key":""}"#.utf8)))
        XCTAssertNil(CloudConfig.read(Data(#"{"url":"http://a.b","key":"k"}"#.utf8)))
        XCTAssertEqual(CloudConfig.read(Data(#"{"url":"https://a.b","key":"k","note":1}"#.utf8))?.key, "k")
    }

    func testTheHashIsTheOneOfTheSpec() throws {
        // SHA-256 of "abc" and of nothing, from FIPS 180-4.
        XCTAssertEqual(CloudData.hash("abc"), "ba7816bf8f01cfea")
        XCTAssertEqual(CloudData.hash(""), "e3b0c44298fc1c14")
        XCTAssertEqual(CloudData.hash(String(repeating: "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq", count: 1)), "248d6a61d20638b8")
        let data = try CloudData(["b": 0.1, "a": 2])
        XCTAssertEqual(String(decoding: data.json, as: UTF8.self), #"{"a":2,"b":0.1}"#)
        let row = String(decoding: try data.row(["user_id": "u"]), as: UTF8.self)
        XCTAssertTrue(row.hasSuffix(#","data":{"a":2,"b":0.1}}"#), row)
        XCTAssertEqual((try JSONSerialization.jsonObject(with: Data(row.utf8)) as? [String: Any])?["hash"] as? String, data.hash)
    }

    func testSignUp() async throws {
        let client = makeClient()
        let answer = try await client.signUp(email: "new+tennis@example.com", password: "password-n")
        guard case .signedIn(let account) = answer else { return XCTFail("no login") }
        XCTAssertEqual(account.email, "new+tennis@example.com")
        XCTAssertEqual(try store.load()?.userID, account.userID)
        let request = try XCTUnwrap(server.requests.first)
        XCTAssertEqual(request.url.absoluteString, "https://project.example.co/auth/v1/signup?redirect_to=https://vudat081299.github.io/Papers/pages/tennis-dashboard.html")
        XCTAssertNil(request.headers["Authorization"], "the public key is no token")

        let taken = await failure { _ = try await client.signUp(email: "a@example.com", password: "password-x") }
        XCTAssertEqual(taken, .refused(status: 422, code: "user_already_exists"))
        server.wantsConfirmation = true
        let waiting = try await client.signUp(email: "c@example.com", password: "password-c")
        XCTAssertEqual(waiting, .mustConfirm)
        let early = await failure { _ = try await client.signIn(email: "c@example.com", password: "password-c") }
        XCTAssertEqual(early, .refused(status: 400, code: "email_not_confirmed"))
    }

    func testATokenIsReplacedBeforeItsEnd() async throws {
        let client = try await signedIn()
        try await client.delete(session: "one", as: "user-a")
        XCTAssertEqual(server.count("POST", "/auth/v1/token"), 0)
        clock.now += 3590
        try await client.delete(session: "one", as: "user-a")
        XCTAssertEqual(server.count("POST", "/auth/v1/token"), 1)
        XCTAssertEqual(try store.load()?.accessToken, "access-2")
        XCTAssertEqual(server.requests.last?.headers["Authorization"], "Bearer access-2")
        XCTAssertEqual(server.requests.first { $0.url.path == "/auth/v1/token" }?.timeout, 5, "the live row waits for it")
    }

    /// The refresh token is good for one use, so the calls have to share it.
    func testManyCallsRefreshOnce() async throws {
        let client = try await signedIn()
        server.endAccessTokens()
        server.onRequest = { _ in try? await Task.sleep(nanoseconds: 5_000_000) }
        try await withThrowingTaskGroup(of: Void.self) { group in
            for _ in 0..<8 { group.addTask { try await client.delete(session: "one", as: "user-a") } }
            try await group.waitForAll()
        }
        XCTAssertEqual(server.count("POST", "/auth/v1/token"), 1)
    }

    func testOnlyARefusedRefreshTokenEndsTheLogin() async throws {
        let client = try await signedIn()
        clock.now += 4000
        for trouble in [Result<HTTPReply, URLError>.success(HTTPReply(status: 503, body: Data("<html>".utf8))), .success(FakeServer.refusal(429, "over_request_rate_limit")),
                        .success(HTTPReply(status: 200, body: Data("<html>Wi-Fi</html>".utf8))), .failure(URLError(.timedOut))] {
            server.answer(trouble)
            let error = await failure { try await client.delete(session: "one", as: "user-a") }
            XCTAssertNotNil(error)
            XCTAssertNotEqual(error, .signedOut)
            XCTAssertNotNil(try store.load())
        }
        try await client.delete(session: "one", as: "user-a")

        server.endLogins()
        let error = await failure { try await client.delete(session: "one", as: "user-a") }
        XCTAssertEqual(error, .signedOut)
        XCTAssertNil(try store.load())
    }

    func testOlderRefusalsAreUnderstood() {
        XCTAssertEqual(CloudError(HTTPReply(status: 400, body: Data(#"{"code":400,"error_code":"session_expired","msg":"m"}"#.utf8))), .refused(status: 400, code: "session_expired"))
        XCTAssertTrue(CloudError(HTTPReply(status: 400, body: Data(#"{"error":"invalid_grant","error_description":"d"}"#.utf8))).endsLogin)
        XCTAssertFalse(CloudError(HTTPReply(status: 502)).endsLogin)
    }

    func testNothingIsSentAsSomebodyElse() async throws {
        let client = try await signedIn()
        let error = await failure { try await client.delete(session: "one", as: "user-b") }
        XCTAssertEqual(error, .signedOut)
        XCTAssertTrue(server.requests.isEmpty)
        XCTAssertNotNil(try store.load())
    }

    func testChangePassword() async throws {
        let client = try await signedIn()
        let account = CloudAccount(userID: "user-a", email: "a@example.com")
        let wrong = await failure { try await client.changePassword(from: "guess", to: "password-2", of: account) }
        XCTAssertEqual(wrong, .refused(status: 400, code: "invalid_credentials"))
        try await client.changePassword(from: "password-a", to: "password-2", of: account)
        _ = try await client.signIn(email: account.email, password: "password-2")
    }

    func testSignOutWorksWithoutANetwork() async throws {
        let client = try await signedIn()
        server.isOnline = false
        await client.signOut("user-a")
        XCTAssertNil(try store.load())
    }

    func testRecover() async throws {
        try await makeClient().recover(email: "a@example.com")
        XCTAssertEqual(server.requests.first?.url.path, "/auth/v1/recover")
        XCTAssertEqual(server.requests.first?.url.query, "redirect_to=https://vudat081299.github.io/Papers/pages/tennis-dashboard.html")
    }
}
