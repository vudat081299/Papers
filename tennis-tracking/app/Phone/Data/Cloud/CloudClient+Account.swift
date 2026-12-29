import Foundation

/// Signing up, in and out. Passwords are sent and forgotten.
extension CloudClient {
    enum SignUp: Equatable, Sendable {
        case signedIn(CloudAccount)
        /// The server wants to know that the address is the player's own. It answers the same when the address already has an account.
        case mustConfirm
    }

    private struct Credentials: Encodable, Sendable { let email: String; let password: String }
    private static let redirect = [URLQueryItem(name: "redirect_to", value: CloudConfig.dashboard.absoluteString)]

    func signUp(email: String, password: String) async throws -> SignUp {
        struct Answer: Decodable { let access_token: String?; let id: String?; let user: User?; struct User: Decodable { let id: String } }
        let data = try await open("POST", "/auth/v1/signup", query: Self.redirect, body: Credentials(email: email, password: password))
        guard let answer = try? JSONDecoder().decode(Answer.self, from: data), answer.id != nil || answer.user != nil else { throw CloudError.unreadable }
        guard answer.access_token != nil else { return .mustConfirm }
        let tokens = try tokens(from: data)
        keep(tokens)
        return .signedIn(tokens.account)
    }

    func signIn(email: String, password: String) async throws -> CloudAccount {
        let data = try await open("POST", "/auth/v1/token", query: [.init(name: "grant_type", value: "password")], body: Credentials(email: email, password: password))
        let tokens = try tokens(from: data)
        keep(tokens)
        return tokens.account
    }

    func sendConfirmation(to email: String) async throws {
        _ = try await open("POST", "/auth/v1/resend", query: Self.redirect, body: ["type": "signup", "email": email])
    }

    /// The new password is typed on the web page. The server does not say whether the address has an account.
    func recover(email: String) async throws {
        _ = try await open("POST", "/auth/v1/recover", query: Self.redirect, body: ["email": email])
    }

    /// Signs in anew first: that checks the old password, and the server may ask for a recent login. It ends the logins elsewhere.
    func changePassword(from old: String, to new: String, of account: CloudAccount) async throws {
        guard try await signIn(email: account.email, password: old).userID == account.userID else { throw CloudError.signedOut }
        let body = try JSONEncoder().encode(["password": new, "current_password": old])
        _ = try await call("PUT", "/auth/v1/user", body: body, as: account.userID)
    }

    /// Only of this phone. Without a network the server keeps a login that nobody has any more.
    func signOut(_ userID: String) async {
        _ = try? await call("POST", "/auth/v1/logout", query: [.init(name: "scope", value: "local")], as: userID)
        forget()
    }

    /// The account and every row of it.
    func deleteAccount(_ userID: String) async throws {
        _ = try await call("POST", "/rest/v1/rpc/delete_account", body: Data("{}".utf8), as: userID)
        forget()
    }
}
