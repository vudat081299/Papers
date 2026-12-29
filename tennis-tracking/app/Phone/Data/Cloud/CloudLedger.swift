import Foundation
import TennisCore

/// What the phone remembers about the web: who is signed in, what was sent, and as whose.
struct CloudLedger: Codable, Equatable, Sendable {
    struct Sent: Codable, Equatable, Sendable {
        var owner: String
        /// Of the files, so that an unchanged session need not be read again.
        var fingerprint: String?
        /// Of the row on the server; `nil` until its answer came.
        var hash: String?
        /// The server does not take it as it is.
        var isRefused = false
    }

    var account: CloudAccount?
    /// E-mail by user, of everyone who signed in on this phone.
    var known: [String: String] = [:]
    /// Users who read what is sent and agreed.
    var agreed: Set<String> = []
    var isAutomatic = true
    /// Unix seconds.
    var lastSync: Double?
    /// By session. One whose folder is gone still has a row to delete.
    var sessions: [String: Sent] = [:]
    /// By user.
    var answers: [String: Sent] = [:]

    mutating func forget(_ userID: String) {
        sessions = sessions.filter { $0.value.owner != userID }
        answers[userID] = nil
        agreed.remove(userID)
        known[userID] = nil
    }
}

actor CloudLedgerStore {
    private let url: URL
    private var known: CloudLedger?

    init(url: URL) { self.url = url }

    /// Throws while the file cannot be opened, as before the first unlock of the phone. A damaged one starts anew: everything is sent once more.
    func read() throws -> CloudLedger {
        if let known { return known }
        guard FileManager.default.fileExists(atPath: url.path) else { return CloudLedger() }
        let data = try Data(contentsOf: url)
        let ledger = (try? TennisJSON.decode(CloudLedger.self, from: data)) ?? CloudLedger()
        known = ledger
        return ledger
    }

    @discardableResult
    func update(_ change: @Sendable (inout CloudLedger) -> Void) throws -> CloudLedger {
        let old = try read()
        var new = old
        change(&new)
        guard new != old else { return old }
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try TennisJSON.write(new, to: url)
        known = new
        return new
    }
}
