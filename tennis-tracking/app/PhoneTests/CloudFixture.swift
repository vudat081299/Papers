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
    private var marked: Set<String> = []
    private var corrections: [[String: Any]] = []
    private var clock = 0
    private var refreshes: Set<String> = []
    private var accesses: [String: String] = [:]
    private var count = 0
    private var script: [Result<HTTPReply, URLError>] = []
    private var isUp = true

    var accounts = ["a@example.com": Account(id: "user-a", password: "password-a"), "b@example.com": Account(id: "user-b", password: "password-b")]
    var wantsConfirmation = false
    /// Sessions it answers with 400.
    var refused: Set<String> = []
    /// `false`: a server whose owner has not run the newest `schema.sql`.
    var remembersRemoved = true
    /// Likewise, for the corrections of the web page.
    var hasEdits = true
    /// Called before each answer.
    var onRequest: (@Sendable (HTTPRequest) async -> Void)?
    /// Done, and the phone never hears of it.
    var losesAnswer: (@Sendable (HTTPRequest) -> Bool)?

    var isOnline: Bool { get { lock.withLock { isUp } } set { lock.withLock { isUp = newValue } } }
    var requests: [HTTPRequest] { lock.withLock { seen } }
    /// "session user id" and "answers user".
    var rows: [String: [String: Any]] { lock.withLock { stored } }
    /// "user id" of the sessions that were deleted.
    var marks: Set<String> { lock.withLock { marked } }
    func count(_ method: String, _ path: String) -> Int { requests.filter { $0.method == method && $0.url.path == path }.count }
    /// Sessions that went out, new ones and changed ones.
    var uploads: Int { count("POST", "/rest/v1/sessions") + count("PATCH", "/rest/v1/sessions") }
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
            corrections = corrections.filter { $0["user_id"] as? String != user }
            marked = marked.filter { !$0.hasPrefix("\(user ?? "") ") }
        }
    }
    /// As on the web page.
    func deleteSession(_ id: String, of user: String) { lock.withLock { remove(id, of: user) } }
    /// The trigger of `schema.sql`.
    private func remove(_ id: String, of user: String) {
        if stored.removeValue(forKey: "session \(user) \(id)") != nil, remembersRemoved { marked.insert("\(user) \(id)") }
        corrections.removeAll { $0["user_id"] as? String == user && $0["session_id"] as? String == id }
    }
    /// As another phone writes a session, or the app from before, which replaces the whole row.
    func setSession(_ id: String, startedAt: String = "2026-01-01T08:00:00Z", _ data: [String: Any], hash: String, of user: String = "user-a") {
        lock.withLock {
            stored["session \(user) \(id)"] = ["user_id": user, "session_id": id, "started_at": startedAt, "hash": hash, "data": data]
            marked.remove("\(user) \(id)")
        }
    }
    /// What the player picks on the web page for one stroke. `at`: in seconds since 1970, else one second after the last one.
    func correct(_ stroke: String, in session: String, _ field: String, to value: String?, was: String? = nil, t: Double, at: Double? = nil, of user: String = "user-a") {
        lock.withLock {
            count += 1
            clock += 1
            corrections.removeAll { $0["session_id"] as? String == session && $0["stroke_id"] as? String == stroke && $0["field"] as? String == field }
            corrections.append(["user_id": user, "session_id": session, "stroke_id": stroke, "field": field, "value": value ?? NSNull(), "was": was ?? NSNull(), "t_s": t,
                                "edit_id": String(format: "edit-%04d", count), "taken_at": NSNull(),
                                "updated_at": Timestamp.string(Date(timeIntervalSince1970: at ?? Date().timeIntervalSince1970 + 3600 + Double(clock)))])
        }
    }
    var edits: [[String: Any]] { lock.withLock { corrections } }
    /// Corrections that no phone has taken.
    var waitingEdits: Int { edits.filter { $0["taken_at"] is NSNull }.count }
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
            let reply = try reply(to: request)
            if losesAnswer?(request) == true { throw URLError(.timedOut) }
            return reply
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
            marked = marked.filter { !$0.hasPrefix("\(user) ") }
        case (_, "/rest/v1/removed_sessions") where !remembersRemoved: return Self.refusal(404, "PGRST205")
        case ("DELETE", "/rest/v1/removed_sessions"): marked.remove("\(user) \(query["session_id"]!.dropFirst(3))")
        case ("GET", "/rest/v1/removed_sessions"):
            return try answer(marked.map { $0.split(separator: " ") }.map { ["user_id": String($0[0]), "session_id": String($0[1])] }, query)
        case ("POST", "/rest/v1/sessions"):
            XCTAssertEqual(query["on_conflict"], "user_id,session_id")
            XCTAssertEqual(query["select"], "hash")
            XCTAssertEqual(request.headers["Prefer"], "resolution=ignore-duplicates,return=representation")
            guard body["user_id"] as? String == user else { return Self.refusal(403, "42501") }
            let id = body["session_id"] as! String
            guard accounts.contains(where: { $0.value.id == user }) else { return Self.refusal(409, "23503") }
            if refused.contains(id) { return Self.refusal(400, "23514") }
            if stored["session \(user) \(id)"] != nil { return HTTPReply(status: 200, body: Data("[]".utf8)) }
            stored["session \(user) \(id)"] = body
            marked.remove("\(user) \(id)")
            return HTTPReply(status: 201, body: Data(#"[{"hash":"h"}]"#.utf8))
        case ("PATCH", "/rest/v1/sessions"):
            XCTAssertEqual(query["select"], "hash")
            XCTAssertEqual(request.headers["Prefer"], "return=representation")
            XCTAssertEqual(query["user_id"], "eq.\(user)")
            let id = query["session_id"]!.dropFirst(3), key = "session \(user) \(id)"
            guard let there = stored[key], "eq.\(there["hash"]!)" == query["hash"] else { return HTTPReply(status: 200, body: Data("[]".utf8)) }
            if refused.contains(String(id)) { return Self.refusal(400, "23514") }
            stored[key] = there.merging(body) { $1 }
            return HTTPReply(status: 200, body: Data(#"[{"hash":"h"}]"#.utf8))
        case ("GET", "/rest/v1/sessions"):
            return try answer(stored.filter { $0.key.hasPrefix("session ") }.map(\.value), query)
        case (_, "/rest/v1/stroke_edits") where !hasEdits: return Self.refusal(404, "PGRST205")
        case ("GET", "/rest/v1/stroke_edits"): return try answer(corrections, query)
        case ("PATCH", "/rest/v1/stroke_edits"):
            XCTAssertEqual(Set(body.keys), ["taken_at"])
            for index in corrections.indices where Self.fits(corrections[index], query) { corrections[index]["taken_at"] = body["taken_at"]! }
        case ("DELETE", "/rest/v1/sessions"): remove(String(query["session_id"]!.dropFirst(3)), of: user)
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

    /// As PostgREST, but two rows at a time: nobody may take a short answer for the whole.
    private func answer(_ rows: [[String: Any]], _ query: [String: String]) throws -> HTTPReply {
        let order = query["order"], columns = query["select"]!.split(separator: ",").map(String.init)
        let found = rows.filter { Self.fits($0, query) }.sorted { a, b in order.map { (a[$0] as! String) < (b[$0] as! String) } ?? false }
        return HTTPReply(status: 200, body: try JSONSerialization.data(withJSONObject: found.prefix(2).map { row in row.filter { columns.contains($0.key) } }))
    }

    private static func fits(_ row: [String: Any], _ query: [String: String]) -> Bool {
        query.filter { !["select", "order"].contains($0.key) }.allSatisfy { column, test in
            let parts = test.split(separator: ".", maxSplits: 1).map(String.init), value = row[column] as? String
            switch parts[0] {
            case "eq": return value == parts[1]
            case "gt": return value.map { $0 > parts[1] } ?? false
            case "is": return value == nil
            case "in": return value.map { parts[1].dropFirst().dropLast().split(separator: ",").map(String.init).contains($0) } ?? false
            default: XCTFail(test); return false
            }
        }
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
