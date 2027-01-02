import Foundation
import TennisCore

/// Where a session stands on the way to the web.
enum CloudStanding: Equatable, Sendable {
    case online
    /// New or changed since it was sent.
    case waiting
    /// The server did not take it as it is.
    case refused
    /// Sent by another account before.
    case foreign
    /// The player deleted it on the web page; here it stays.
    case removed
    /// The web has numbers from a film that this phone does not have, so what is there stays.
    case fuller
    /// Its private notes cannot be read, so nobody knows whether another account has sent it.
    case unreadable
    /// Nothing to send until its strokes are found.
    case unfinished
}

/// Every session of the phone against the ledger, told from file dates alone.
struct CloudSurvey: Equatable, Sendable {
    struct Entry: Equatable, Sendable {
        let info: SessionInfo
        let standing: CloudStanding
        let fingerprint: String
    }

    /// Newest first.
    var entries: [Entry] = []
    /// Deleted here, perhaps still on the server.
    var gone: [String] = []
    /// Sent once, and their folders are missing although nobody deleted them here.
    var lost: [String] = []

    var standings: [String: CloudStanding] { Dictionary(entries.map { ($0.info.sessionID, $0.standing) }, uniquingKeysWith: { $1 }) }
    /// Their numbers together make the answers.
    var own: [Entry] { entries.filter { ![.foreign, .removed, .fuller, .unfinished, .unreadable].contains($0.standing) } }

    static func read(_ repository: SessionRepository, _ ledger: CloudLedger, for userID: String) async throws -> CloudSurvey {
        var survey = CloudSurvey()
        for info in try await repository.sessions() {
            let id = info.sessionID
            if repository.hasNothingToSend(id) { continue }
            let fingerprint = repository.fingerprint(id)
            let owner: String?
            do { owner = try await repository.work(id).owner } catch {
                Log.fail(.cloud, "read the notes of a session", error)
                survey.entries.append(Entry(info: info, standing: .unreadable, fingerprint: fingerprint))
                continue
            }
            let standing: CloudStanding
            if let owner, owner != userID {
                standing = .foreign
            } else if let sent = ledger.sessions[id], sent.owner == userID, sent.isRemoved == true {
                standing = .removed
            } else if !repository.isReadyForWeb(id) {
                standing = .unfinished
            } else if let sent = ledger.sessions[id], sent.owner == userID, sent.fingerprint == fingerprint {
                standing = sent.isRefused ? .refused : sent.isFuller == true ? .fuller : .online
            } else {
                standing = .waiting
            }
            survey.entries.append(Entry(info: info, standing: standing, fingerprint: fingerprint))
        }
        // In this order, because a session may be deleted right now: the note is written before the folder goes.
        let missing = ledger.sessions.filter { $0.value.owner == userID && !repository.exists($0.key) }.map(\.key).sorted()
        let deleted = try await repository.deletedSessions()
        (survey.gone, survey.lost) = (missing.filter(deleted.contains), missing.filter { !deleted.contains($0) })
        return survey
    }
}
