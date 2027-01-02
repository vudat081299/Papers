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
        /// Deleted here, and the server is being told. Its row may be gone already, which is then no word of the web page. Optional as below.
        var isDeleted: Bool?
        /// Deleted on the web page, so it stays away. Optional, for ledgers from before.
        var isRemoved: Bool?
        /// "Gửi lại lên web": the mark on the server does not count until the row is there again. Optional as above.
        var isWanted: Bool?
        /// Of what was sent last, while its answer has not come: a row with this hash is from here, too.
        var tried: String?
        /// The row has more than this phone could send, so it stays as it is: see `CloudSyncRun.meet`.
        var isFuller: Bool?

        /// As far as this phone knows.
        var isOnWeb: Bool { isRemoved != true && (hash ?? tried) != nil }
    }

    struct SentAnswers: Codable, Equatable, Sendable {
        /// Of everything they are made from, so that they need not be counted again. `nil` until the answer of the server came.
        var fingerprint: String?
        /// Of the row as this phone last left it.
        var hash: String?
        /// What this phone may have said in that row: the last thing it knows to have arrived, and everything it tried to say since. Without
        /// it nobody could tell a value cleared here from one that another phone knows. Optional, for ledgers from before.
        var told: [WebAnswers]?
    }

    var account: CloudAccount?
    /// E-mail by user, of everyone who signed in on this phone.
    var known: [String: String] = [:]
    /// Users who read what is sent and agreed.
    var agreed: Set<String> = []
    /// The list of what is sent that they read. Raised whenever something is added to it: then everybody is asked again.
    var terms = CloudLedger.currentTerms
    static let currentTerms = 2
    var isAutomatic = true
    /// Unix seconds.
    var lastSync: Double?
    /// By session. One whose folder is gone still has a row to delete.
    var sessions: [String: Sent] = [:]
    /// By user.
    var answers: [String: SentAnswers] = [:]
    /// Copies from the web that the player does not want on this phone: the user by session. Nothing is deleted on the web for it.
    var hidden: [String: String] = [:]

    mutating func forget(_ userID: String) {
        sessions = sessions.filter { $0.value.owner != userID }
        answers[userID] = nil
        hidden = hidden.filter { $0.value != userID }
        agreed.remove(userID)
        known[userID] = nil
    }
}

extension CloudLedger {
    init(from decoder: Decoder) throws {
        let box = try decoder.container(keyedBy: CodingKeys.self)
        self.init()
        account = try box.decodeIfPresent(CloudAccount.self, forKey: .account)
        known = try box.decode([String: String].self, forKey: .known)
        // Agreed to a shorter list, so nothing goes out until they have read the new one.
        if try box.decodeIfPresent(Int.self, forKey: .terms) == Self.currentTerms { agreed = try box.decode(Set<String>.self, forKey: .agreed) }
        isAutomatic = try box.decode(Bool.self, forKey: .isAutomatic)
        lastSync = try box.decodeIfPresent(Double.self, forKey: .lastSync)
        sessions = try box.decode([String: Sent].self, forKey: .sessions)
        answers = try box.decode([String: SentAnswers].self, forKey: .answers)
        hidden = try box.decodeIfPresent([String: String].self, forKey: .hidden) ?? [:]
    }
}

actor CloudLedgerStore {
    private let url: URL
    private var known: CloudLedger?
    /// The file could not be read and a new one was begun, so nobody knows any more who was signed in.
    private(set) var wasDamaged = false

    init(url: URL) { self.url = url }

    /// Throws while the file cannot be opened, as before the first unlock of the phone. A damaged one is put aside and starts anew: everything is sent once more.
    func read() throws -> CloudLedger {
        if let known { return known }
        guard FileManager.default.fileExists(atPath: url.path) else { return CloudLedger() }
        let data = try Data(contentsOf: url)
        do { known = try TennisJSON.decode(CloudLedger.self, from: data) } catch {
            Log.fail(.cloud, "read the ledger", error)
            keepDamaged()
            (known, wasDamaged) = (CloudLedger(), true)
        }
        return known ?? CloudLedger()
    }

    private func keepDamaged() {
        let kept = url.appendingPathExtension("damaged")
        try? FileManager.default.removeItem(at: kept)
        do { try FileManager.default.moveItem(at: url, to: kept) } catch { Log.fail(.cloud, "keep the damaged ledger", error) }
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
