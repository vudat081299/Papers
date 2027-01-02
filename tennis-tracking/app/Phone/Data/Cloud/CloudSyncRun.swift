import Foundation
import TennisCore

/// The answers rest on the whole history and on the trials, which the layer above knows.
protocol WebAnswerSource: Sendable {
    /// Changes when the answers could change although no session did.
    var version: String { get }
    /// `nil` when none of the sessions has strokes.
    func answers(of sessions: [String]) async throws -> WebAnswers?
}

/// One pass: notes what was deleted on the web page, deletes the rows of deleted sessions, sends what changed, then the answers. Every row is noted at once, so a pass cut off half-way
/// goes on where it stopped. What the server cannot do for one session does not hold back the others; no answer at all ends the pass.
struct CloudSyncRun: Sendable {
    let userID: String
    let client: CloudClient
    let repository: SessionRepository
    let ledger: CloudLedgerStore
    let answers: any WebAnswerSource
    /// Still written to by the analysis.
    var skipping: Set<String> = []
    /// Offers the refused ones again.
    var isAsked = false

    func run(progress: @Sendable (_ done: Int, _ total: Int) -> Void) async throws {
        try await noteRemoved()
        var survey = try await CloudSurvey.read(repository, ledger.read(), for: userID)
        if try await noteMarked(survey) { survey = try await CloudSurvey.read(repository, ledger.read(), for: userID) }
        var trouble: CloudError?
        for id in survey.gone {
            do { try await delete(id) } catch let error as CloudError where error.isServerTrouble { trouble = error }
        }
        let work = survey.entries.filter {
            ($0.standing == .waiting || isAsked && $0.standing == .refused) && !skipping.contains($0.info.sessionID)
        }
        for (index, entry) in work.enumerated() {
            try Task.checkCancellation()
            progress(index, work.count)
            do { try await send(entry) } catch let error as CloudError where error.isServerTrouble { trouble = error }
        }
        try Task.checkCancellation()
        try await sendAnswers(survey.own)
        progress(work.count, work.count)
        // What is left gets its next try.
        if let trouble { throw trouble }
    }

    private func delete(_ id: String) async throws {
        try await client.delete(session: id, as: userID)
        // One deleted on the web page before keeps its mark: it may still come back here from a backup or from the Watch.
        if try await ledger.read().sessions[id]?.isRemoved != true { try await client.unmark(session: id, as: userID) }
        try await ledger.update { $0.sessions[id] = nil }
    }

    /// Rows the server once took and has no more: the player deleted them on the web page, and they must not come back with the next change.
    private func noteRemoved() async throws {
        let userID = userID
        let sent = try await ledger.read().sessions.filter { $0.value.owner == userID && $0.value.hash != nil && $0.value.isRemoved != true }
        guard !sent.isEmpty else { return }
        let there = try await client.sessionIDs(as: userID)
        let removed = sent.keys.filter { !there.contains($0) }
        guard !removed.isEmpty else { return }
        try await ledger.update { ledger in removed.forEach { ledger.sessions[$0]?.isRemoved = true } }
    }

    /// Sessions of which this phone does not know whether the server ever had them, as after a new installation: the server remembers
    /// those deleted on the web page. Asked only when there is one. `true`: some were noted.
    private func noteMarked(_ survey: CloudSurvey) async throws -> Bool {
        let (userID, known) = (userID, try await ledger.read().sessions)
        let unknown = survey.entries.filter {
            guard $0.standing == .waiting else { return false }
            guard let sent = known[$0.info.sessionID], sent.owner == userID else { return true }
            return sent.hash == nil && sent.isWanted != true
        }.map(\.info.sessionID)
        guard !unknown.isEmpty else { return false }
        let marked = try await client.removedIDs(as: userID).intersection(unknown)
        guard !marked.isEmpty else { return false }
        // The server has had them, so they belong to this account.
        for id in marked { try await repository.claim(id, for: userID) }
        try await ledger.update { ledger in marked.forEach { ledger.sessions[$0] = .init(owner: userID, isRemoved: true) } }
        return true
    }

    private func send(_ entry: CloudSurvey.Entry) async throws {
        let id = entry.info.sessionID
        let (userID, fingerprint) = (userID, entry.fingerprint)
        let data: CloudData
        do {
            guard let web = try await repository.webSession(repository.bundle(id)) else { return }
            data = try CloudData(web)
        } catch {
            // One damaged session must not hold back the others. It is not noted, so it is tried again once it is repaired.
            return Log.fail(.cloud, "read a session for the web", error)
        }
        // Deleted, or joined with another one, while it was read.
        guard repository.exists(id) else { return }
        let before = try await ledger.read().sessions[id]
        if before?.owner == userID, before?.hash == data.hash, before?.isRefused == false {
            try await ledger.update { $0.sessions[id]?.fingerprint = fingerprint }
            return
        }
        // Before it goes out: an answer that never comes back must not leave a row that nobody remembers.
        try await repository.claim(id, for: userID)
        let isWanted = before?.owner == userID ? before?.isWanted : nil
        try await ledger.update { $0.sessions[id] = .init(owner: userID, isWanted: isWanted) }
        do {
            if before?.owner == userID, before?.hash != nil {
                // Only changed, never added: the player may have deleted it on the web page a moment ago.
                guard try await client.change(session: id, startedAt: entry.info.startedAt, data, as: userID) else {
                    try await ledger.update { $0.sessions[id] = .init(owner: userID, isRemoved: true) }
                    return
                }
            } else {
                try await client.put(session: id, startedAt: entry.info.startedAt, data, as: userID)
            }
            try await ledger.update { $0.sessions[id] = .init(owner: userID, fingerprint: fingerprint, hash: data.hash) }
        } catch let error as CloudError where error.isAboutTheRow {
            try await ledger.update { $0.sessions[id] = .init(owner: userID, fingerprint: fingerprint, isRefused: true, isWanted: isWanted) }
        }
    }

    /// Other phones of the account write the same row, so it is read before it is written, and written only while it is still as it was read.
    private func sendAnswers(_ own: [CloudSurvey.Entry]) async throws {
        let userID = userID
        let ids = own.map(\.info.sessionID)
        let fingerprint = CloudData.hash((own.map(\.fingerprint) + [answers.version]).joined(separator: "\n"))
        let before = try await ledger.read().answers[userID]
        guard before?.fingerprint != fingerprint else { return }
        let mine = try await answers.answers(of: ids)
        // This phone has nothing to say and never had.
        guard mine != nil || before != nil else { return }
        var told = before?.told
        for _ in 0..<3 {
            let there = try await client.answers(as: userID)
            // A ledger from before knows only the hash: a row nobody touched since is all its own.
            if told == nil, let data = there?.data, there?.hash == before?.hash { told = [data] }
            let hasAll = try await client.sessionIDs(as: userID).isSubset(of: ids)
            let data = try WebAnswers.merged(mine, into: there?.data, told: told ?? [], hasAll: hasAll).map { try CloudData($0) }
            if data?.hash != there?.hash {
                // Before it goes out: the row may arrive and its answer not.
                if let mine {
                    let said = (told ?? []).filter { $0 != mine } + [mine]
                    try await ledger.update { $0.answers[userID] = .init(hash: before?.hash, told: said) }
                }
                guard try await client.replaceAnswers(there?.hash, with: data, as: userID) else { continue }
            }
            try await ledger.update { $0.answers[userID] = mine.map { .init(fingerprint: fingerprint, hash: data?.hash, told: [$0]) } }
            return
        }
        // Another phone writes all the time; the next try has its own time.
        throw CloudError.refused(status: 409, code: "answers_changed")
    }
}
