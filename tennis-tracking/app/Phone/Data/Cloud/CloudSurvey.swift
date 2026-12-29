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
    /// Deleted here, still on the server.
    var gone: [String] = []

    var standings: [String: CloudStanding] { Dictionary(entries.map { ($0.info.sessionID, $0.standing) }, uniquingKeysWith: { $1 }) }
    /// Their numbers together make the answers.
    var own: [Entry] { entries.filter { $0.standing != .foreign && $0.standing != .unfinished } }

    static func read(_ repository: SessionRepository, _ ledger: CloudLedger, for userID: String) async throws -> CloudSurvey {
        var survey = CloudSurvey()
        for info in try await repository.sessions() {
            let id = info.sessionID
            let fingerprint = repository.fingerprint(id)
            // Its own notes cannot be read: better not sent than sent as somebody else's.
            let owner = try await repository.work(id).owner
            let standing: CloudStanding
            if let owner, owner != userID {
                standing = .foreign
            } else if !repository.isReadyForWeb(id) {
                standing = .unfinished
            } else if let sent = ledger.sessions[id], sent.owner == userID, sent.fingerprint == fingerprint {
                standing = sent.isRefused ? .refused : .online
            } else {
                standing = .waiting
            }
            survey.entries.append(Entry(info: info, standing: standing, fingerprint: fingerprint))
        }
        survey.gone = ledger.sessions.filter { $0.value.owner == userID && !repository.exists($0.key) }.map(\.key).sorted()
        return survey
    }
}
