import Foundation
import TennisCore

/// Sessions of the account that this phone has no recording of: what the web has, only to look at. Kept in a folder of its own, so that nothing
/// that sends, analyses, joins or exports sessions ever meets one. Everything in it can be fetched again.
actor CopyStore {
    /// Raised when the app keeps more of a row than it did; then every copy is fetched again.
    static let reader = 1

    /// `copy.json`. `session`: `nil` when it could not be read, so that it is not fetched again and again.
    private struct Copy: Codable {
        var hash: String
        var reader: Int
        /// Of the app that could not read it.
        var build: String
        var synthetic: Bool
        var session: WebSession?
    }

    private struct Owner: Codable {
        var userID: String
        enum CodingKeys: String, CodingKey { case userID = "user_id" }
    }

    private let folder: URL
    private let build: String
    private var known: [String: Copy]?
    private var edits: [String: [StrokeEdit]] = [:]

    init(folder: URL, build: String = Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "") { (self.folder, self.build) = (folder, build) }

    // MARK: Whose they are

    /// The account whose sessions these are; what belongs to nobody is not shown.
    var owner: String? { (try? TennisJSON.read(Owner.self, from: ownerURL))?.userID }

    /// The copies of anybody else go first.
    func belong(to userID: String) throws {
        guard owner != userID else { return }
        try clear()
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        SessionRepository.excludeFromBackup(folder)
        try TennisJSON.write(Owner(userID: userID), to: ownerURL)
    }

    func clear() throws {
        (known, edits) = ([:], [:])
        guard FileManager.default.fileExists(atPath: folder.path) else { return }
        // Without an owner nothing is shown, whatever happens to the rest.
        if FileManager.default.fileExists(atPath: ownerURL.path) { try FileManager.default.removeItem(at: ownerURL) }
        try FileManager.default.removeItem(at: folder)
    }

    // MARK: Reading

    /// With the corrections that no phone has taken yet.
    func all() -> [String: WebSession] { copies().compactMapValues(\.session).reduce(into: [:]) { $0[$1.key] = laid($1.value) } }

    func session(_ id: String) -> WebSession? { copies()[id]?.session.map(laid) }

    /// As it was fetched, if it could be read.
    func row(_ id: String) -> CloudSession? { copies()[id].flatMap { copy in copy.session.map { CloudSession(hash: copy.hash, session: $0) } } }

    private func laid(_ session: WebSession) -> WebSession { edits[session.sessionID].map(session.laying) ?? session }

    func curves(_ id: String) -> CurveFile? {
        guard copies()[id] != nil else { return nil }
        return try? JSONDecoder().decode(CurveFile.self, from: Data(contentsOf: url(id, Self.curvesName)))
    }

    /// Changes with everything that `session` gives.
    func version(_ id: String) -> String { ([copies()[id]?.hash ?? ""] + (edits[id] ?? []).map(\.editID).sorted()).joined(separator: " ") }

    /// Everything that was fetched, shown or not.
    var ids: Set<String> { Set(copies().keys) }

    /// On the web, but written by an app that knows more than this one.
    var unread: Int { copies().values.filter { $0.session == nil && !$0.synthetic }.count }

    private func copies() -> [String: Copy] {
        if let known { return known }
        var found: [String: Copy] = [:]
        if owner != nil {
            for id in (try? FileManager.default.contentsOfDirectory(atPath: folder.path)) ?? [] {
                // Without it the fetching was cut off, and it is fetched again.
                found[id] = try? JSONDecoder().decode(Copy.self, from: Data(contentsOf: url(id, Self.copyName)))
            }
            let waiting = (try? TennisJSON.readIfPresent([StrokeEdit].self, from: editsURL)) ?? nil
            edits = Dictionary(grouping: waiting ?? [], by: \.sessionID)
        }
        known = found
        return found
    }

    // MARK: Writing

    /// The id becomes the name of a folder.
    static func isName(_ id: String) -> Bool { !id.isEmpty && id.count <= 64 && id.allSatisfy { $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-") } }

    /// `hash`: of the row as the server has it now.
    func needs(_ id: String, hash: String) -> Bool {
        guard let copy = copies()[id] else { return true }
        let isLost = copy.session == nil && !copy.synthetic && copy.build != build
        return copy.hash != hash || copy.reader < Self.reader || isLost
    }

    func save(_ row: CloudSession, as id: String) throws {
        guard Self.isName(id), owner != nil else { throw CocoaError(.fileWriteInvalidFileName) }
        var copies = copies()
        let parts = row.session.flatMap { $0.sessionID == id ? $0.withoutCurves() : nil }
        let copy = Copy(hash: row.hash, reader: Self.reader, build: build, synthetic: row.isSynthetic, session: parts?.session)
        try FileManager.default.createDirectory(at: folder.appendingPathComponent(id), withIntermediateDirectories: true)
        // The session last: with it the copy is whole.
        if let parts { try write(parts.curves, id, Self.curvesName) }
        try write(copy, id, Self.copyName)
        copies[id] = copy
        known = copies
    }

    /// `new`: every correction that waits for a phone. Those of the sessions in `behind`, whose copies are still the old ones, stay until they are fetched:
    /// a phone has taken them since, and the old value would come back for a while. `true`: something has changed.
    func lay(_ new: [StrokeEdit], keeping behind: Set<String>) throws -> Bool {
        let copies = copies()
        var laid = Dictionary(grouping: new.filter { copies[$0.sessionID] != nil }, by: \.sessionID)
        for id in behind {
            let fresh = Set((laid[id] ?? []).map(\.key))
            let old = (edits[id] ?? []).filter { !fresh.contains($0.key) }
            if !old.isEmpty { laid[id, default: []] += old }
        }
        laid = laid.mapValues { $0.sorted { $0.key < $1.key } }
        guard laid != edits else { return false }
        try TennisJSON.write(laid.values.flatMap { $0 }.sorted { ($0.sessionID, $0.key) < ($1.sessionID, $1.key) }, to: editsURL)
        edits = laid
        return true
    }

    func remove(_ ids: [String]) {
        var copies = copies()
        for id in ids where copies.removeValue(forKey: id) != nil {
            edits[id] = nil
            do { try FileManager.default.removeItem(at: folder.appendingPathComponent(id)) } catch { Log.fail(.cloud, "remove a copy", error) }
        }
        known = copies
    }

    /// On one line: with a line for every number the files would be three times as long.
    private func write(_ value: some Encodable, _ id: String, _ name: String) throws { try JSONEncoder().encode(value).write(to: url(id, name), options: .atomic) }

    private static let copyName = "copy.json", curvesName = "curves.json"
    private func url(_ id: String, _ name: String) -> URL { folder.appendingPathComponent(id).appendingPathComponent(name) }
    private var ownerURL: URL { folder.appendingPathComponent("owner.json") }
    private var editsURL: URL { folder.appendingPathComponent("edits.json") }
}
