import Foundation
import TennisCore

/// Recordings whose row on the web is the work of somebody else: another phone, or this one before it lost its ledger.
extension CloudSyncRun {
    /// Nothing may be written over such a row before the phone has read it.
    func isStrange(_ id: String, _ sent: CloudLedger.Sent?, _ pass: Pass) -> Bool {
        guard let there = pass.there[id] else { return false }
        return there != sent?.hash && there != sent?.tried
    }

    /// Of this account.
    func sent(_ id: String) async throws -> CloudLedger.Sent? { try await ledger.read().sessions[id].flatMap { $0.owner == userID ? $0 : nil } }

    /// Before the corrections are taken, which were made with these rows in view.
    func meetStrangers(_ survey: CloudSurvey, _ pass: inout Pass) async throws {
        for entry in survey.entries where [.online, .waiting, .refused, .fuller].contains(entry.standing) && !skipping.contains(entry.info.sessionID) {
            let id = entry.info.sessionID, sent = try await sent(id)
            // A folder that came back may know less than the row it once sent.
            let knowsLess = try await repository.work(id).told.isEmpty || sent?.isFuller == true
            guard isStrange(id, sent, pass) || (pass.there[id] != nil && knowsLess && entry.standing == .waiting) else { continue }
            do { _ = try await meet(entry, &pass) } catch let error as CloudError where error.isServerTrouble { pass.trouble = error }
        }
        // Recordings have taken their place, unless one is still to take over what its copy says.
        var left: [String] = []
        for id in await copies.ids where repository.exists(id) && repository.isReadyForWeb(id) && !skipping.contains(id) {
            let owner = try? await repository.work(id).owner
            if try await !isStrange(id, sent(id), pass) || owner != nil && owner != userID { left.append(id) }
        }
        await copies.remove(left)
    }

    /// What the player said there goes into the files. `true`: this phone has something to send on top of it.
    func meet(_ entry: CloudSurvey.Entry, _ pass: inout Pass) async throws -> Bool {
        let id = entry.info.sessionID, userID = userID, copy = await copies.row(id)
        // When it is gone since, the next write finds out.
        guard let row = copy?.hash == pass.there[id] ? copy : try await client.session(id, as: userID) else { return true }
        pass.there[id] = row.hash
        let isWanted = try await sent(id)?.isWanted
        var sent = CloudLedger.Sent(owner: userID, hash: row.hash, isWanted: isWanted)
        if let web = row.session, web.sessionID == id {
            let taken: SessionRepository.Taken
            do {
                try await repository.claim(id, for: userID)
                taken = try await repository.adopt(web, session: id)
            } catch {
                Log.fail(.cloud, "take over what the web has of a session", error)
                return false
            }
            if taken.hasChanged { pass.report.hasNews = true }
            if web.filmS != nil, !repository.isFilmed(id), isWanted != true {
                (sent.isFuller, sent.fingerprint) = (true, taken.after)
            } else if entry.standing == .online, !taken.isAhead, taken.before == entry.fingerprint {
                // Nothing of its own to say. Two phones that wrote their own row over that of the other would never end.
                sent.fingerprint = taken.after
            }
        } else if isWanted != true {
            // Nobody here can read it.
            (sent.isFuller, sent.fingerprint) = (true, repository.fingerprint(id))
        }
        let noted = sent
        try await ledger.update { $0.sessions[id] = noted }
        return noted.fingerprint == nil
    }
}
