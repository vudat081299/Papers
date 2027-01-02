import Foundation

/// Talks to the server and keeps the login fresh. Two calls never refresh it at the same time: a refresh token is good for one use.
actor CloudClient {
    private static let apiVersion = "2024-01-01"
    /// Seconds before its end at which a token is replaced.
    private static let margin = 60.0
    /// Every call waits for the new token, the live row too. A second try soon after a lost answer still gets it: the server takes
    /// the old refresh token for ten seconds more.
    private static let refreshPatience = 5.0

    private let config: CloudConfig
    private let http: any HTTPSending
    private let store: any TokenStore
    private let now: @Sendable () -> Double
    private var tokens: CloudTokens?
    private var refreshing: Task<CloudTokens, Error>?

    init(config: CloudConfig, http: any HTTPSending, store: any TokenStore, now: @escaping @Sendable () -> Double = { Date().timeIntervalSince1970 }) {
        (self.config, self.http, self.store, self.now) = (config, http, store, now)
    }

    // MARK: Login

    func login() throws -> CloudTokens? {
        if let tokens { return tokens }
        do { tokens = try store.load() } catch {
            Log.fail(.cloud, "read the login", error)
            throw CloudError.locked
        }
        return tokens
    }

    func keep(_ new: CloudTokens) {
        tokens = new
        // It still works until the app is closed.
        do { try store.save(new) } catch { Log.fail(.cloud, "keep the login", error) }
    }

    func forget() {
        tokens = nil
        do { try store.clear() } catch { Log.fail(.cloud, "remove the login", error) }
    }

    /// Only of this phone, and at once: whoever signs in while the server is told stays signed in. Without a network the server keeps a login that nobody has any more.
    func signOut(_ userID: String) async {
        let token = try? await token(of: userID)
        guard tokens.map({ $0.userID == userID && (token == nil || $0.accessToken == token) }) ?? true else { return }
        forget()
        guard let token else { return }
        _ = try? await answer(to: request("POST", "/auth/v1/logout", [.init(name: "scope", value: "local")], headers: [:], body: nil, token: token))
    }

    // MARK: Calls

    /// Without a login.
    func open(_ method: String, _ path: String, query: [URLQueryItem] = [], body: some Encodable & Sendable, timeout: Double? = nil) async throws -> Data {
        try await answer(to: request(method, path, query, headers: [:], body: JSONEncoder().encode(body), token: nil, timeout: timeout))
    }

    /// As one user. When another one has signed in meanwhile, nothing is sent.
    func call(_ method: String, _ path: String, query: [URLQueryItem] = [], headers: [String: String] = [:], body: Data? = nil, timeout: Double? = nil, as userID: String) async throws -> Data {
        let token = try await self.token(of: userID)
        do {
            return try await answer(to: request(method, path, query, headers: headers, body: body, token: token, timeout: timeout))
        } catch let error as CloudError where error.doubtsLogin {
            // Its time was not up yet by the clock of this phone, or the account was deleted elsewhere: the refresh tells.
            let next = try await self.token(of: userID, insteadOf: token)
            return try await answer(to: request(method, path, query, headers: headers, body: body, token: next, timeout: timeout))
        }
    }

    private func request(_ method: String, _ path: String, _ query: [URLQueryItem], headers: [String: String], body: Data?, token: String?, timeout: Double? = nil) throws -> HTTPRequest {
        guard var parts = URLComponents(string: config.url) else { throw CloudError.unreadable }
        parts.path = (parts.path.hasSuffix("/") ? String(parts.path.dropLast()) : parts.path) + path
        if !query.isEmpty { parts.queryItems = query }
        // A plus sign would be read as a space.
        parts.percentEncodedQuery = parts.percentEncodedQuery?.replacingOccurrences(of: "+", with: "%2B")
        guard let url = parts.url else { throw CloudError.unreadable }
        // The public key is no token: it goes into `apikey` alone.
        var all = ["apikey": config.key, "Accept": "application/json", "X-Supabase-Api-Version": Self.apiVersion]
        if let token { all["Authorization"] = "Bearer \(token)" }
        if body != nil { all["Content-Type"] = "application/json" }
        return HTTPRequest(method: method, url: url, headers: all.merging(headers) { $1 }, body: body, timeout: timeout)
    }

    private func answer(to request: HTTPRequest) async throws -> Data {
        let reply: HTTPReply
        do {
            reply = try await http.send(request)
        } catch let error as CloudError {
            throw error
        } catch {
            if Task.isCancelled { throw CancellationError() }
            Log.fail(.cloud, "reach the server", error)
            throw CloudError.offline
        }
        guard reply.isSuccess else {
            let error = CloudError(reply)
            // The path names no session; the rest of the address does.
            if case .refused(let status, let code) = error { Log.note(.cloud, "\(request.method) \(request.url.path): \(status) \(code ?? "")") }
            throw error
        }
        return reply.body
    }

    // MARK: Refresh

    private func token(of userID: String, insteadOf used: String? = nil) async throws -> String {
        guard let tokens = try login(), tokens.userID == userID else { throw CloudError.signedOut }
        if tokens.accessToken != used, tokens.expiresAt - now() > Self.margin { return tokens.accessToken }
        let next = try await refreshed(tokens)
        guard next.userID == userID else { throw CloudError.signedOut }
        return next.accessToken
    }

    private func refreshed(_ old: CloudTokens) async throws -> CloudTokens {
        if let refreshing { return try await refreshing.value }
        // On its own, so that a call given up half-way does not lose the token that comes back.
        let task = Task { try await refresh(old) }
        refreshing = task
        defer { refreshing = nil }
        return try await task.value
    }

    private func refresh(_ old: CloudTokens) async throws -> CloudTokens {
        do {
            let data = try await open("POST", "/auth/v1/token", query: [.init(name: "grant_type", value: "refresh_token")], body: ["refresh_token": old.refreshToken], timeout: Self.refreshPatience)
            let new = try tokens(from: data)
            // The player signed out while this was under way.
            guard tokens?.refreshToken == old.refreshToken else { throw CloudError.signedOut }
            keep(new)
            return new
        } catch let error as CloudError where error.endsLogin {
            if tokens?.refreshToken == old.refreshToken { forget() }
            throw CloudError.signedOut
        }
    }

    func tokens(from data: Data) throws -> CloudTokens {
        struct Answer: Decodable {
            struct User: Decodable { let id: String; let email: String? }
            let access_token: String
            let refresh_token: String
            let expires_in: Double
            let user: User
        }
        guard let answer = try? JSONDecoder().decode(Answer.self, from: data) else { throw CloudError.unreadable }
        return CloudTokens(userID: answer.user.id, email: answer.user.email ?? "", accessToken: answer.access_token, refreshToken: answer.refresh_token,
                           expiresAt: now() + answer.expires_in)
    }
}
