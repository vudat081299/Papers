import CryptoKit
import Foundation
import TennisCore

/// What one row carries: the JSON exactly as it is sent, and its short name.
struct CloudData: Equatable, Sendable {
    let json: Data
    let hash: String

    init(_ value: some Encodable) throws {
        let encoder = JSONEncoder()
        // The same numbers have to give the same hash.
        encoder.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
        json = try encoder.encode(value)
        hash = Self.hash(json)
    }

    /// The first 16 characters of SHA-256.
    static func hash(_ data: Data) -> String { SHA256.hash(data: data).prefix(8).map { String(format: "%02x", $0) }.joined() }
    static func hash(_ text: String) -> String { hash(Data(text.utf8)) }

    /// `head`: the other columns. The data is put in as it is, because encoding it again could write a number in another way.
    func row(_ head: [String: String]) throws -> Data {
        var row = try JSONEncoder().encode(head.merging(["hash": hash]) { $1 })
        row.removeLast()
        return row + Data(",\"data\":".utf8) + json + Data("}".utf8)
    }
}

extension CloudClient {
    private static let merge = ["Prefer": "resolution=merge-duplicates,return=minimal"]

    /// Sent again after a lost answer, it replaces the same row.
    func put(session id: String, startedAt: String, _ data: CloudData, as userID: String) async throws {
        let row = try data.row(["user_id": userID, "session_id": id, "started_at": startedAt])
        _ = try await call("POST", "/rest/v1/sessions", query: [.init(name: "on_conflict", value: "user_id,session_id")], headers: Self.merge, body: row, as: userID)
    }

    func put(answers data: CloudData, as userID: String) async throws {
        _ = try await call("POST", "/rest/v1/answers", query: [.init(name: "on_conflict", value: "user_id")], headers: Self.merge, body: data.row(["user_id": userID]), as: userID)
    }

    /// Replaces the one live row of the user. Gives up soon: half a second later there is a newer one.
    func put(live: WebLive, as userID: String) async throws {
        struct Row: Encodable {
            let user_id: String
            let session_id: String
            let data: WebLive
        }
        let row = try JSONEncoder().encode(Row(user_id: userID, session_id: live.sessionID, data: live))
        _ = try await call("POST", "/rest/v1/live", query: [.init(name: "on_conflict", value: "user_id")], headers: Self.merge, body: row, timeout: 3, as: userID)
    }

    /// Every session of the user that the server has.
    func sessionIDs(as userID: String) async throws -> Set<String> {
        struct Row: Decodable { let session_id: String }
        var found: Set<String> = []
        // The server decides how many it gives at once, so only an empty answer is the end.
        while true {
            let query = [URLQueryItem(name: "select", value: "session_id"), URLQueryItem(name: "user_id", value: "eq.\(userID)"),
                         URLQueryItem(name: "order", value: "session_id"), URLQueryItem(name: "offset", value: String(found.count))]
            let data = try await call("GET", "/rest/v1/sessions", query: query, as: userID)
            guard let rows = try? JSONDecoder().decode([Row].self, from: data) else { throw CloudError.unreadable }
            let before = found.count
            found.formUnion(rows.map(\.session_id))
            if found.count == before { return found }
        }
    }

    func delete(session id: String, as userID: String) async throws {
        let row = [URLQueryItem(name: "user_id", value: "eq.\(userID)"), URLQueryItem(name: "session_id", value: "eq.\(id)")]
        _ = try await call("DELETE", "/rest/v1/sessions", query: row, headers: ["Prefer": "return=minimal"], as: userID)
    }

    func deleteAnswers(as userID: String) async throws {
        _ = try await call("DELETE", "/rest/v1/answers", query: [.init(name: "user_id", value: "eq.\(userID)")], headers: ["Prefer": "return=minimal"], as: userID)
    }
}
