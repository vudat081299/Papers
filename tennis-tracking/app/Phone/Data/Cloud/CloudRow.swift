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
    /// Adds a row. `false`: there is one already, and it stays as it is.
    func add(session id: String, startedAt: String, _ data: CloudData, as userID: String) async throws -> Bool {
        let row = try data.row(["user_id": userID, "session_id": id, "started_at": startedAt])
        let query = [URLQueryItem(name: "on_conflict", value: "user_id,session_id"), URLQueryItem(name: "select", value: "hash")]
        return try await touched(call("POST", "/rest/v1/sessions", query: query, headers: ["Prefer": "resolution=ignore-duplicates,return=representation"], body: row, as: userID))
    }

    /// Replaces the row that still has the hash `old`. `false`: it is not there any more, or somebody wrote it meanwhile; nothing has changed.
    func change(session id: String, from old: String, startedAt: String, _ data: CloudData, as userID: String) async throws -> Bool {
        let query = Self.row(id, of: userID) + [URLQueryItem(name: "hash", value: "eq.\(old)"), URLQueryItem(name: "select", value: "hash")]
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
        _ = try await call("POST", "/rest/v1/live", query: [.init(name: "on_conflict", value: "user_id")], headers: ["Prefer": "resolution=merge-duplicates,return=minimal"], body: row, timeout: 3, as: userID)
    }

    /// Every session of the user that the server has.
    func sessions(as userID: String) async throws -> [CloudListing] {
        try await all("sessions", "session_id,hash,started_at", by: "session_id", \CloudListing.id, as: userID)
    }

    /// `nil`: it is not there any more.
    func session(_ id: String, as userID: String) async throws -> CloudSession? {
        try await rows(call("GET", "/rest/v1/sessions", query: Self.row(id, of: userID) + [.init(name: "select", value: "hash,data")], as: userID)).first
    }

    func hash(ofSession id: String, as userID: String) async throws -> String? {
        struct Row: Decodable { let hash: String }
        let rows: [Row] = try await rows(call("GET", "/rest/v1/sessions", query: Self.row(id, of: userID) + [.init(name: "select", value: "hash")], as: userID))
        return rows.first?.hash
    }

    /// Every session that was deleted on the web page. None on a server that does not remember them yet.
    func removedIDs(as userID: String) async throws -> Set<String> {
        struct Row: Decodable { let session_id: String }
        do { return Set(try await all("removed_sessions", "session_id", by: "session_id", \Row.session_id, as: userID).map(\.session_id)) }
        catch let error as CloudError where error.isAboutTheTable { return [] }
    }

    /// Corrections made on the web page that no phone has taken. None on a server that cannot keep them yet.
    func edits(as userID: String) async throws -> [StrokeEdit] {
        let which = URLQueryItem(name: "taken_at", value: "is.null")
        do { return try await all("stroke_edits", "session_id,stroke_id,field,value,was,t_s,edit_id,updated_at,taken_at", by: "edit_id", \StrokeEdit.editID, [which], as: userID) }
        catch let error as CloudError where error.isAboutTheTable { return [] }
    }

    /// One the player has changed again meanwhile has another id, so it keeps waiting.
    func noteTaken(_ edits: [String], as userID: String) async throws {
        for start in stride(from: 0, to: edits.count, by: Self.idsPerCall) {
            let ids = edits[start..<min(start + Self.idsPerCall, edits.count)].joined(separator: ",")
            let query = [URLQueryItem(name: "user_id", value: "eq.\(userID)"), URLQueryItem(name: "edit_id", value: "in.(\(ids))"), URLQueryItem(name: "taken_at", value: "is.null")]
            let body = try JSONEncoder().encode(["taken_at": Timestamp.string(Date())])
            _ = try await call("PATCH", "/rest/v1/stroke_edits", query: query, headers: ["Prefer": "return=minimal"], body: body, as: userID)
        }
    }

    /// An address must not get too long.
    private static let idsPerCall = 50

    /// Every row of the user, page by page. `key`: a column with another value in every row. A page begins after the last row of the one before, so that
    /// a row deleted in between does not hide another one: a session missing here counts as deleted on the web.
    private func all<Row: Decodable>(_ table: String, _ columns: String, by key: String, _ value: KeyPath<Row, String>, _ which: [URLQueryItem] = [], as userID: String) async throws -> [Row] {
        let query = [URLQueryItem(name: "select", value: columns), URLQueryItem(name: "user_id", value: "eq.\(userID)")] + which + [URLQueryItem(name: "order", value: key)]
        var found: [Row] = []
        // The server decides how many it gives at once, so only an empty answer is the end.
        while true {
            let after = found.last.map { [URLQueryItem(name: key, value: "gt.\($0[keyPath: value])")] } ?? []
            let page: [Row] = try await rows(call("GET", "/rest/v1/\(table)", query: query + after, as: userID))
            if page.isEmpty { return found }
            found += page
        }
    }

    private func rows<Row: Decodable>(_ reply: Data) throws -> [Row] {
        do { return try JSONDecoder().decode([Row].self, from: reply) } catch { throw CloudError.unreadable }
    }

    private static func row(_ id: String, of userID: String) -> [URLQueryItem] {
        [URLQueryItem(name: "user_id", value: "eq.\(userID)"), URLQueryItem(name: "session_id", value: "eq.\(id)")]
    }

    func delete(session id: String, as userID: String) async throws { try await delete(id, from: "sessions", as: userID) }

    /// The server marks whatever is deleted; a session that was deleted on the phone needs no mark.
    func unmark(session id: String, as userID: String) async throws {
        do { try await delete(id, from: "removed_sessions", as: userID) } catch let error as CloudError where error.isAboutTheTable {}
    }

    private func delete(_ id: String, from table: String, as userID: String) async throws {
        _ = try await call("DELETE", "/rest/v1/\(table)", query: Self.row(id, of: userID), headers: ["Prefer": "return=minimal"], as: userID)
    }
}

/// One line of the list of sessions on the server.
struct CloudListing: Decodable, Equatable, Sendable {
    let id: String
    let hash: String
    let startedAt: String
    enum CodingKeys: String, CodingKey { case id = "session_id", hash, startedAt = "started_at" }
}
