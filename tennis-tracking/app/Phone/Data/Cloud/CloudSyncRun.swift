import Foundation
import TennisCore

/// The answers rest on the whole history and on the trials, which the layer above knows.
protocol WebAnswerSource: Sendable {
    /// Changes when the answers could change although no session did.
    var version: String { get }
    /// `nil` when none of the sessions has strokes.
    func answers(of sessions: [String]) async throws -> WebAnswers?
}

/// What a pass did, also when it was cut off.
struct CloudReport: Sendable {
    /// Something on this phone is not as it was shown.
    var hasNews = false
    /// Copies are left for the next pass.
    var hasMore = false
    /// Copies there is no room for.
    var unfetched = 0
    var error: (any Error)?
}

struct CloudProgress: Equatable, Sendable {
    var done: Int
    var total: Int
    /// Copies come from the web. Otherwise sessions go there.
    var isFetching = false
}

/// One pass between this phone and the web (SPEC section 8): what was deleted on either side, the corrections of the web page, the sessions that changed here,
/// the answers, and last the copies of sessions that this phone has no recording of. Every step is noted at once, so a pass cut off half-way goes on where it
/// stopped. What the server cannot do for one session does not hold back the others; no answer at all ends the pass.
struct CloudSyncRun: Sendable {
    let userID: String
    let client: CloudClient
    let repository: SessionRepository
    let copies: CopyStore
    let ledger: CloudLedgerStore
    let answers: any WebAnswerSource
    /// Still written to by the analysis.
    var skipping: Set<String> = []
    /// Offers the refused ones again.
    var isAsked = false
    /// The player has agreed to what is sent. Without that nothing on the server is changed.
    var maySend = true
    var freeBytes: @Sendable () -> Int64? = { Device.freeBytes }

    typealias Show = @Sendable (CloudProgress) -> Void

    /// What the steps of one pass hand on to each other.
    struct Pass {
        /// Hash by session, as on the server.
        var there: [String: String] = [:]
        /// Corrections that are in the files now, by session.
        var settled: [String: Set<String>] = [:]
        /// Sessions whose row says what the files say.
        var landed: Set<String> = []
        /// What is left gets its next try.
        var trouble: CloudError?
        var report = CloudReport()
    }

    func run(_ show: Show) async -> CloudReport {
        var pass = Pass()
        do { try await carryOut(&pass, show) } catch { pass.report.error = error }
        return pass.report
    }

    private func carryOut(_ pass: inout Pass, _ show: Show) async throws {
        // A full disk must not hold back what is sent.
        do { try await copies.belong(to: userID) } catch { Log.fail(.cloud, "prepare the copies", error) }
        // Before the list: what a phone takes in between is in the row that the list names, and no copy goes back to its old value.
        let edits = try await client.edits(as: userID)
        let listed = try await client.sessions(as: userID).filter { CopyStore.isName($0.id) }
        pass.there = Dictionary(listed.map { ($0.id, $0.hash) }, uniquingKeysWith: { $1 })
        try await compare(pass.there)
        let found = try await survey()
        // Their folders are gone and nobody deleted them, so the web may hold all that is left: they come back as copies.
        for id in found.lost { await forgetAgreement(id) }
        try await ledger.update { ledger in found.lost.forEach { ledger.sessions[$0] = nil } }
        if maySend {
            try await noteMarked(found, pass.there)
            try await delete(found.gone, &pass)
        }
        try await hideUnclaimed(pass.there)
        try await meetStrangers(found, &pass)
        try await take(edits, &pass)
        if maySend {
            let survey = try await survey()
            let hasSent = try await send(survey, &pass, show)
            try await noteTaken(&pass)
            let now = hasSent ? try await self.survey() : survey
            // While the web still has a session that was deleted here, nobody can tell whose numbers are in the answers.
            if now.gone.isEmpty { try await sendAnswers(now.own) }
        }
        try await fetch(listed, edits, &pass, show)
        if let trouble = pass.trouble { throw trouble }
    }

    private func survey() async throws -> CloudSurvey { try await CloudSurvey.read(repository, ledger.read(), for: userID) }

    // MARK: Deleted here, deleted there

    /// What happened to the rows of this phone while it was not looking.
    private func compare(_ there: [String: String]) async throws {
        let (userID, repository) = (userID, repository)
        // Another phone has sent it again, with what that one knows.
        for (id, sent) in try await ledger.read().sessions where sent.owner == userID && sent.isRemoved == true && there[id] != nil { await forgetAgreement(id) }
        try await ledger.update { ledger in
            for (id, sent) in ledger.sessions where sent.owner == userID {
                if there[id] == nil {
                    // The player deleted it on the web page, and it must not come back with the next change.
                    if sent.hash != nil, sent.isDeleted != true { ledger.sessions[id]?.isRemoved = true }
                } else if sent.isRemoved == true, repository.exists(id) {
                    // Another phone has sent it again.
                    ledger.sessions[id]?.isRemoved = nil
                } else if !sent.isOnWeb, !repository.exists(id) {
                    // It did so after the player deleted it here, where nothing said that the web would lose it: see `hideUnclaimed`.
                    ledger.sessions[id] = nil
                }
            }
        }
    }

    private func forgetAgreement(_ id: String) async {
        do { try await repository.forgetAgreement(id) } catch { Log.fail(.cloud, "forget what the web had of a session", error) }
    }

    private func delete(_ gone: [String], _ pass: inout Pass) async throws {
        for id in gone {
            do {
                // One deleted on the web page before keeps its mark: it may still come back here from a backup or from the Watch.
                let isFirst = try await ledger.read().sessions[id]?.isRemoved != true
                if isFirst { try await ledger.update { $0.sessions[id]?.isDeleted = true } }
                try await client.delete(session: id, as: userID)
                pass.there[id] = nil
                if isFirst { try await client.unmark(session: id, as: userID) }
                try await ledger.update { $0.sessions[id] = nil }
                try await repository.forgetDeleted(id)
            } catch let error as CloudError where error.isServerTrouble { pass.trouble = error }
        }
    }

    /// Deleted here, and the web has them without this phone knowing of it. That is no reason to delete them there, only not to show them.
    private func hideUnclaimed(_ there: [String: String]) async throws {
        let (userID, known) = (userID, try await ledger.read().sessions)
        for id in try await repository.deletedSessions() where there[id] != nil && known[id] == nil && !repository.exists(id) {
            try await ledger.update { $0.hidden[id] = userID }
            try await repository.forgetDeleted(id)
        }
    }

    /// Sessions of which this phone does not know whether the server ever had them, as after a new installation: the server remembers
    /// those deleted on the web page. Asked only when there is one.
    private func noteMarked(_ survey: CloudSurvey, _ there: [String: String]) async throws {
        let (userID, known) = (userID, try await ledger.read().sessions)
        let unknown = survey.entries.filter {
            guard $0.standing == .waiting, there[$0.info.sessionID] == nil else { return false }
            guard let sent = known[$0.info.sessionID], sent.owner == userID else { return true }
            return sent.hash == nil && sent.isWanted != true
        }.map(\.info.sessionID)
        guard !unknown.isEmpty else { return }
        let marked = try await client.removedIDs(as: userID).intersection(unknown)
        guard !marked.isEmpty else { return }
        // The server has had them, so they belong to this account.
        for id in marked { try await repository.claim(id, for: userID) }
        try await ledger.update { ledger in marked.forEach { ledger.sessions[$0] = .init(owner: userID, isRemoved: true) } }
    }

    // MARK: Sending

    /// `true`: there was something to send.
    private func send(_ survey: CloudSurvey, _ pass: inout Pass, _ show: Show) async throws -> Bool {
        let work = survey.entries.filter { entry in
            let id = entry.info.sessionID
            guard !skipping.contains(id) else { return false }
            switch entry.standing {
            case .waiting: return true
            case .refused: return isAsked
            // A correction came that the files had already. Does the row have it?
            case .online: return pass.settled[id]?.isEmpty == false
            default: return false
            }
        }
        for (index, entry) in work.enumerated() {
            try Task.checkCancellation()
            show(CloudProgress(done: index, total: work.count))
            do { try await send(entry, &pass) } catch let error as CloudError where error.isServerTrouble || error == .sessionChanged { pass.trouble = error }
        }
        try Task.checkCancellation()
        show(CloudProgress(done: work.count, total: work.count))
        return !work.isEmpty
    }

    /// Writes only over the row it knows: another phone, or the web page, may be at the same session.
    private func send(_ entry: CloudSurvey.Entry, _ pass: inout Pass) async throws {
        let (id, userID) = (entry.info.sessionID, userID)
        func note(_ sent: CloudLedger.Sent) async throws { try await ledger.update { $0.sessions[id] = sent } }
        for _ in 0..<Self.tries {
            let before = try await sent(id), there = pass.there[id]
            // It could not be read, or has more than this phone: nothing is written over it.
            guard !isStrange(id, before, pass), before?.isFuller != true else { return }
            let fingerprint = repository.fingerprint(id)
            guard let (data, words) = await data(of: id), repository.exists(id) else { return }
            func land() async throws {
                pass.there[id] = data.hash
                pass.landed.insert(id)
                try await repository.agree(on: words, session: id)
                try await note(.init(owner: userID, fingerprint: fingerprint, hash: data.hash))
            }
            try await repository.claim(id, for: userID)
            if there == data.hash { return try await land() }
            // Before it goes out: an answer that never comes back must not leave a row that nobody remembers.
            try await repository.offer(words, session: id)
            try await note(.init(owner: userID, hash: there, isWanted: before?.isWanted, tried: data.hash))
            do {
                let isThere: Bool
                if let there {
                    isThere = try await client.change(session: id, from: there, startedAt: entry.info.startedAt, data, as: userID)
                } else {
                    isThere = try await client.add(session: id, startedAt: entry.info.startedAt, data, as: userID)
                }
                if isThere { return try await land() }
            } catch let error as CloudError where error.isAboutTheRow {
                return try await note(.init(owner: userID, fingerprint: fingerprint, hash: there, isRefused: true, isWanted: before?.isWanted))
            }
            pass.there[id] = try await client.hash(ofSession: id, as: userID)
            // Only changed, never added again: the player has deleted it on the web page a moment ago.
            if there != nil, pass.there[id] == nil { return try await note(.init(owner: userID, isRemoved: true)) }
            // Another phone was faster.
            if try await isStrange(id, sent(id), pass), try await !meet(entry, &pass) { return }
        }
        throw CloudError.sessionChanged
    }

    private static let tries = 3

    /// `nil`: nothing to send, or one of its files is damaged. That must not hold back the others. It is not noted, so it is tried again once it is repaired.
    private func data(of id: String) async -> (CloudData, [StrokeWord])? {
        do { return try await repository.webSession(repository.bundle(id)).map { (try CloudData($0), $0.words) } } catch {
            Log.fail(.cloud, "read a session for the web", error)
            return nil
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
            let hasAll = try await client.sessions(as: userID).allSatisfy { ids.contains($0.id) }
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
