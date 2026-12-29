import Foundation

/// The login as the server gave it. Never written anywhere but into a `TokenStore`, and never into the log.
struct CloudTokens: Codable, Equatable, Sendable {
    var userID: String
    var email: String
    var accessToken: String
    /// Good for one use: every refresh brings the next one.
    var refreshToken: String
    /// Unix seconds on the clock of this phone.
    var expiresAt: Double

    var account: CloudAccount { CloudAccount(userID: userID, email: email) }
}

struct CloudAccount: Codable, Equatable, Sendable {
    var userID: String
    var email: String
}

protocol TokenStore: Sendable {
    /// `nil`: nobody is signed in. Throws when that cannot be told, as before the first unlock of the phone.
    func load() throws -> CloudTokens?
    func save(_ tokens: CloudTokens) throws
    func clear() throws
}
