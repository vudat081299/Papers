import Foundation
import TennisCore

/// `SessionWork/deleted.json`: the sessions that were deleted here and may still be on the web. A folder that is merely missing says nothing:
/// only what is noted here is ever deleted there.
struct DeletedSessions {
    private let url: URL
    private var known: Set<String>?
    /// Could not be written yet, as while the phone is locked.
    private var waiting: Set<String> = []

    init(url: URL) { self.url = url }

    /// Nothing was ever noted, as before the app knew this file.
    var isNew: Bool { !FileManager.default.fileExists(atPath: url.path) }

    /// Throws while the phone is locked, and while something is not written: it would pass for a session that was lost. A damaged file counts as empty:
    /// then nothing is deleted on the web.
    mutating func ids() throws -> Set<String> {
        if !waiting.isEmpty { try write(read().union(waiting)) }
        return try read()
    }

    private mutating func read() throws -> Set<String> {
        if let known { return known }
        var ids: Set<String> = []
        if !isNew {
            let data = try Data(contentsOf: url)
            do { ids = try TennisJSON.decode(Set<String>.self, from: data) } catch { Log.fail(.data, "read which sessions were deleted", error) }
        }
        known = ids
        return ids
    }

    mutating func add(_ new: Set<String>) throws {
        waiting.formUnion(new)
        _ = try ids()
    }

    mutating func remove(_ id: String) throws {
        waiting.remove(id)
        guard try ids().contains(id) else { return }
        try write(read().subtracting([id]))
    }

    private mutating func write(_ ids: Set<String>) throws {
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try TennisJSON.write(ids.sorted(), to: url)
        (known, waiting) = (ids, [])
    }
}
