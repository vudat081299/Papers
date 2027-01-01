import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// A server of a few lines: accounts, tokens that are good for one use, and the rows by their primary key.
final class FakeServer: HTTPSending, @unchecked Sendable {
    struct Account { var id: String; var password: String; var isConfirmed = true }

    private let lock = NSLock()
    private var seen: [HTTPRequest] = []
    private var stored: [String: [String: Any]] = [:]
    private var refreshes: Set<String> = []
    private var accesses: [String: String] = [:]
    private var count = 0
    private var script: [Result<HTTPReply, URLError>] = []
    private var isUp = true

    var accounts = ["a@example.com": Account(id: "user-a", password: "password-a"), "b@example.com": Account(id: "user-b", password: "password-b")]
    var wantsConfirmation = false
    /// Sessions it answers with 400.
    var refused: Set<String> = []
    /// Called before each answer.
    var onRequest: (@Sendable (HTTPRequest) async -> Void)?

    var isOnline: Bool { get { lock.withLock { isUp } } set { lock.withLock { isUp = newValue } } }
    var requests: [HTTPRequest] { lock.withLock { seen } }
    /// "session user id" and "answers user".
    var rows: [String: [String: Any]] { lock.withLock { stored } }
    func count(_ method: String, _ path: String) -> Int { requests.filter { $0.method == method && $0.url.path == path }.count }
    func clearLog() { lock.withLock { seen = [] } }
    /// The next answers, whatever is asked.
    func answer(_ replies: Result<HTTPReply, URLError>...) { lock.withLock { script += replies } }
    static func refusal(_ status: Int, _ code: String) -> HTTPReply { HTTPReply(status: status, body: Data(#"{"code":"\#(code)","message":"m"}"#.utf8)) }
    /// As on the web page; the access token goes on for a while.
    func deleteAccount(_ email: String) {
        lock.withLock {
            let user = accounts.removeValue(forKey: email)?.id
            refreshes = refreshes.filter { !$0.hasSuffix(" " + email) }
            stored = stored.filter { $0.value["user_id"] as? String != user }
        }
    }
    /// As on the web page.
    func deleteSession(_ id: String, of user: String) { lock.withLock { stored["session \(user) \(id)"] = nil } }
    /// As another phone, or a version of the app from before, writes it.
    func setAnswers(_ data: Any?, hash: String, of user: String) { lock.withLock { stored["answers \(user)"] = data.map { ["user_id": user, "hash": hash, "data": $0] } } }
    func endAccessTokens() { lock.withLock { accesses = [:] } }
    func endLogins() { lock.withLock { accesses = [:]; refreshes = [] } }

    func send(_ request: HTTPRequest) async throws -> HTTPReply {
        await onRequest?(request)
        return try lock.withLock {
            seen.append(request)
            guard isUp else { throw URLError(.notConnectedToInternet) }
            if !script.isEmpty { return try script.removeFirst().get() }
            return try reply(to: request)
        }
    }

    private func reply(to request: HTTPRequest) throws -> HTTPReply {
        XCTAssertEqual(request.headers["apikey"], "public-key")
        let parts = URLComponents(url: request.url, resolvingAgainstBaseURL: false)!
        let query = Dictionary((parts.queryItems ?? []).map { ($0.name, $0.value ?? "") }) { $1 }
        let body = try request.body.map { try JSONSerialization.jsonObject(with: $0) as! [String: Any] } ?? [:]
        let email = body["email"] as? String ?? "", password = body["password"] as? String ?? ""
        switch (request.method, parts.path) {
        case ("POST", "/auth/v1/signup"):
            if accounts[email] != nil, !wantsConfirmation { return Self.refusal(422, "user_already_exists") }
            accounts[email] = accounts[email] ?? Account(id: "user-\(accounts.count)", password: password, isConfirmed: !wantsConfirmation)
            return wantsConfirmation ? HTTPReply(status: 200, body: Data(#"{"id":"someone","email":"x"}"#.utf8)) : login(email)
        case ("POST", "/auth/v1/token") where query["grant_type"] == "password":
            guard let account = accounts[email], account.password == password else { return Self.refusal(400, "invalid_credentials") }
            return account.isConfirmed ? login(email) : Self.refusal(400, "email_not_confirmed")
        case ("POST", "/auth/v1/token"):
            let token = body["refresh_token"] as! String
            guard refreshes.remove(token) != nil else { return Self.refusal(400, "refresh_token_not_found") }
            return login(String(token.split(separator: " ")[1]))
        case ("POST", "/auth/v1/recover"), ("POST", "/auth/v1/resend"): return HTTPReply(status: 200, body: Data("{}".utf8))
        default: break
        }
        guard let user = accesses[String((request.headers["Authorization"] ?? "").dropFirst("Bearer ".count))] else { return Self.refusal(401, "PGRST303") }
        switch (request.method, parts.path) {
        case ("PUT", "/auth/v1/user"):
            accounts[accounts.first { $0.value.id == user }!.key]!.password = password
        case ("POST", "/auth/v1/logout"): accesses = accesses.filter { $0.value != user }
        case ("POST", "/rest/v1/rpc/delete_account"):
            accounts = accounts.filter { $0.value.id != user }
            stored = stored.filter { $0.value["user_id"] as? String != user }
        case ("POST", "/rest/v1/sessions"):
            XCTAssertEqual(query["on_conflict"], "user_id,session_id")
            XCTAssertEqual(request.headers["Prefer"], "resolution=merge-duplicates,return=minimal")
            guard body["user_id"] as? String == user else { return Self.refusal(403, "42501") }
            let id = body["session_id"] as! String
            guard accounts.contains(where: { $0.value.id == user }) else { return Self.refusal(409, "23503") }
            if refused.contains(id) { return Self.refusal(400, "23514") }
            stored["session \(user) \(id)"] = body
            return HTTPReply(status: 201)
        case ("GET", "/rest/v1/sessions"):
            // Two at a time: nobody may take a short answer for the whole.
            let ids = stored.keys.filter { $0.hasPrefix("session \(user) ") }.map { String($0.split(separator: " ")[2]) }.sorted()
            return HTTPReply(status: 200, body: try JSONSerialization.data(withJSONObject: ids.dropFirst(Int(query["offset"] ?? "0")!).prefix(2).map { ["session_id": $0] }))
        case ("DELETE", "/rest/v1/sessions"): stored["session \(query["user_id"]!.dropFirst(3)) \(query["session_id"]!.dropFirst(3))"] = nil
        case ("GET", "/rest/v1/answers"):
            return HTTPReply(status: 200, body: try JSONSerialization.data(withJSONObject: [stored["answers \(user)"]].compactMap { $0 }))
        case (let method, "/rest/v1/answers"):
            // Answers with the rows it touched, as PostgREST does when asked to.
            let key = "answers \(user)", there = stored[key]
            XCTAssertEqual(query["select"], "hash")
            XCTAssertEqual(request.headers["Prefer"], method == "POST" ? "resolution=ignore-duplicates,return=representation" : "return=representation")
            guard method == "POST" ? there == nil : there != nil && "eq.\(there!["hash"]!)" == query["hash"] else { return HTTPReply(status: 200, body: Data("[]".utf8)) }
            stored[key] = method == "DELETE" ? nil : (there ?? [:]).merging(body) { $1 }
            return HTTPReply(status: 200, body: Data(#"[{"hash":"h"}]"#.utf8))
        case ("POST", "/rest/v1/live"):
            XCTAssertEqual(query["on_conflict"], "user_id")
            XCTAssertEqual(Set(body.keys), ["user_id", "session_id", "data"])
            XCTAssertEqual(request.timeout, 3)
            guard body["user_id"] as? String == user else { return Self.refusal(403, "42501") }
            stored["live \(user)"] = body
        default: return Self.refusal(404, "not_found")
        }
        return HTTPReply(status: 204)
    }

    private func login(_ email: String) -> HTTPReply {
        count += 1
        let (access, refresh, id) = ("access-\(count)", "refresh-\(count) \(email)", accounts[email]!.id)
        accesses[access] = id
        refreshes.insert(refresh)
        return HTTPReply(status: 200, body: Data("""
            {"access_token":"\(access)","token_type":"bearer","expires_in":3600,"expires_at":1,"refresh_token":"\(refresh)","user":{"id":"\(id)","email":"\(email)"}}
            """.utf8))
    }
}

final class MemoryTokens: TokenStore, @unchecked Sendable {
    private let lock = NSLock()
    private var kept: CloudTokens?
    var isLocked = false
    func load() throws -> CloudTokens? { if isLocked { throw CocoaError(.fileReadNoPermission) } else { return lock.withLock { kept } } }
    func save(_ tokens: CloudTokens) throws { lock.withLock { kept = tokens } }
    func clear() throws { lock.withLock { kept = nil } }
}

final class FakeClock: @unchecked Sendable { var now = 1_000_000.0 }

extension CloudConfig {
    static let fake = CloudConfig(url: "https://project.example.co", key: "public-key")
}

/// Waits until something that goes on by itself has happened.
@MainActor
func eventually(_ what: String, file: StaticString = #filePath, line: UInt = #line, _ isTrue: @MainActor () -> Bool) async throws {
    for _ in 0..<500 {
        if isTrue() { return }
        try await Task.sleep(nanoseconds: 10_000_000)
    }
    XCTFail("never: \(what)", file: file, line: line)
}
