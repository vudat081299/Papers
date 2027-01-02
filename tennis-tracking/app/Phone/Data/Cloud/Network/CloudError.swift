import Foundation

enum CloudError: Error, Equatable, Sendable {
    /// No answer came: no network, or the server is away.
    case offline
    /// An answer that is not from our server, such as the login page of a café.
    case unreadable
    /// The server refused. `code`: its own word for the reason, see https://supabase.com/docs/guides/auth/debugging/error-codes.
    case refused(status: Int, code: String?)
    /// The login is over; only the player can start a new one.
    case signedOut
    /// The phone does not hand out the login right now.
    case locked

    /// Another phone wrote the same session every time this one tried to.
    static let sessionChanged = CloudError.refused(status: 409, code: "session_changed")

    init(_ reply: HTTPReply) {
        struct Body: Decodable {
            let code: String?
            let errorCode: String?
            /// The name of the older kind of answer.
            let error: String?

            enum Key: String, CodingKey { case code, errorCode = "error_code", error }

            init(from decoder: Decoder) throws {
                let box = try decoder.container(keyedBy: Key.self)
                // In older answers `code` is the number of the status.
                code = try? box.decode(String.self, forKey: .code)
                errorCode = try? box.decode(String.self, forKey: .errorCode)
                error = try? box.decode(String.self, forKey: .error)
            }
        }
        let body = try? JSONDecoder().decode(Body.self, from: reply.body)
        self = .refused(status: reply.status, code: body?.errorCode ?? body?.code ?? body?.error)
    }

    /// The refresh token is worth nothing any more. Anything else, also a busy server, says nothing about the login.
    var endsLogin: Bool {
        guard case .refused(let status, let code) = self, (400..<500).contains(status), let code else { return false }
        return ["refresh_token_not_found", "refresh_token_already_used", "session_not_found", "session_expired", "user_not_found", "user_banned",
                "invalid_grant"].contains(code)
    }

    /// The token is not taken, or its user does not exist any more (23503: a row that points to nobody).
    var doubtsLogin: Bool {
        guard case .refused(let status, let code) = self else { return false }
        return status == 401 || code == "23503"
    }

    /// The server has no such table: its owner has not run the newest `schema.sql` yet.
    var isAboutTheTable: Bool {
        guard case .refused(404, let code) = self else { return false }
        return code == "PGRST205" || code == "42P01"
    }

    /// This one row is not taken, so the others can go on without it.
    var isAboutTheRow: Bool {
        guard case .refused(let status, _) = self, !doubtsLogin else { return false }
        return [400, 409, 413, 422].contains(status)
    }

    /// The server answers, and could not do this one thing.
    var isServerTrouble: Bool {
        guard case .refused(let status, _) = self else { return false }
        return status >= 500
    }
}
