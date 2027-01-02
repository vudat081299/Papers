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

    /// Replaces a row that the server has. `false`: it is not there any more, nothing has changed.
    func change(session id: String, startedAt: String, _ data: CloudData, as userID: String) async throws -> Bool {
        let query = [URLQueryItem(name: "user_id", value: "eq.\(userID)"), URLQueryItem(name: "session_id", value: "eq.\(id)"), URLQueryItem(name: "select", value: "hash")]
        return try await touched(call("PATCH", "/rest/v1/sessions", query: query, headers: ["Prefer": "return=representation"], body: data.row(["started_at": startedAt]), as: userID))
    }

    /// The server was asked to answer with the rows it touched.
    private func touched(_ reply: Data) throws -> Bool {
        struct Row: Decodable { let hash: String }
        guard let rows = try? JSONDecoder().decode([Row].self, from: reply) else { throw CloudError.unreadable }
        return !rows.isEmpty
    }

    func answers(as userID: String) async throws -> CloudAnswers? {
        struct Row: Decodable {
            let hash: String
            let data: WebAnswers?
            enum Key: String, CodingKey { case hash, data }
            init(from decoder: Decoder) throws {
                let box = try decoder.container(keyedBy: Key.self)
                hash = try box.decode(String.self, forKey: .hash)
                // Written by another version of the app: no reason to stop sending.
                data = try? box.decode(WebAnswers.self, forKey: .data)
            }
        }
        let query = [URLQueryItem(name: "select", value: "hash,data"), URLQueryItem(name: "user_id", value: "eq.\(userID)")]
        let data = try await call("GET", "/rest/v1/answers", query: query, as: userID)
        guard let rows = try? JSONDecoder().decode([Row].self, from: data) else { throw CloudError.unreadable }
        return rows.first.map { CloudAnswers(hash: $0.hash, data: $0.data) }
    }

    /// Writes the answers, or deletes them, only while the row is still the one with the hash `old` (`nil`: there is none).
    /// `false`: another phone was faster, nothing has changed.
    func replaceAnswers(_ old: String?, with new: CloudData?, as userID: String) async throws -> Bool {
        let row = [URLQueryItem(name: "user_id", value: "eq.\(userID)"), URLQueryItem(name: "hash", value: "eq.\(old ?? "")")]
        let hash = URLQueryItem(name: "select", value: "hash"), tell = "return=representation"
        let reply: Data
        switch (old, new) {
        case (nil, nil): return true
        case (nil, let new?):
            reply = try await call("POST", "/rest/v1/answers", query: [.init(name: "on_conflict", value: "user_id"), hash],
                                   headers: ["Prefer": "resolution=ignore-duplicates,\(tell)"], body: new.row(["user_id": userID]), as: userID)
        case (_?, let new?): reply = try await call("PATCH", "/rest/v1/answers", query: row + [hash], headers: ["Prefer": tell], body: new.row([:]), as: userID)
        case (_?, nil): reply = try await call("DELETE", "/rest/v1/answers", query: row + [hash], headers: ["Prefer": tell], as: userID)
        }
        return try touched(reply)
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
    func sessionIDs(as userID: String) async throws -> Set<String> { try await ids(in: "sessions", as: userID) }

    /// Every session that was deleted on the web page. None on a server that does not remember them yet.
    func removedIDs(as userID: String) async throws -> Set<String> {
        do { return try await ids(in: "removed_sessions", as: userID) } catch let error as CloudError where error.isAboutTheTable { return [] }
    }

    private func ids(in table: String, as userID: String) async throws -> Set<String> {
        struct Row: Decodable { let session_id: String }
        var found: Set<String> = []
        // The server decides how many it gives at once, so only an empty answer is the end.
        while true {
            let query = [URLQueryItem(name: "select", value: "session_id"), URLQueryItem(name: "user_id", value: "eq.\(userID)"),
                         URLQueryItem(name: "order", value: "session_id"), URLQueryItem(name: "offset", value: String(found.count))]
            let data = try await call("GET", "/rest/v1/\(table)", query: query, as: userID)
            guard let rows = try? JSONDecoder().decode([Row].self, from: data) else { throw CloudError.unreadable }
            let before = found.count
            found.formUnion(rows.map(\.session_id))
            if found.count == before { return found }
        }
    }

    func delete(session id: String, as userID: String) async throws { try await delete(id, from: "sessions", as: userID) }

    /// The server marks whatever is deleted; a session that was deleted on the phone needs no mark.
    func unmark(session id: String, as userID: String) async throws {
        do { try await delete(id, from: "removed_sessions", as: userID) } catch let error as CloudError where error.isAboutTheTable {}
    }

    private func delete(_ id: String, from table: String, as userID: String) async throws {
        let row = [URLQueryItem(name: "user_id", value: "eq.\(userID)"), URLQueryItem(name: "session_id", value: "eq.\(id)")]
        _ = try await call("DELETE", "/rest/v1/\(table)", query: row, headers: ["Prefer": "return=minimal"], as: userID)
    }
}
