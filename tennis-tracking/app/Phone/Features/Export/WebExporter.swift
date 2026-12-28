import Foundation
import TennisCore

/// Writes the numbers of the sessions into one file for the page on the computer (SPEC section 7).
struct WebExporter: Sendable {
    struct Output: Equatable, Sendable {
        var url: URL
        var sessions = 0
        var strokes = 0
        /// Left out: their strokes have not been looked for yet.
        var withoutStrokes = 0
        /// Left out: one of their files is damaged.
        var unreadable = 0
    }

    enum Failure: Error { case noStrokes, unreadable }

    let repository: SessionRepository
    let trials: [Trial]

    /// `session`: only this one, and then without answers, because those rest on the whole history. Takes the sessions one
    /// by one: the motion of a long one alone fills tens of megabytes. Removes `folder` again when it does not finish.
    func write(only session: String? = nil, into folder: URL, date: Date = Date(),
               progress: @escaping @Sendable (_ done: Int, _ total: Int) -> Void) async throws -> Output {
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            return try await write(session, to: folder.appendingPathComponent(Self.fileName(date)), date: date, progress: progress)
        } catch {
            try? FileManager.default.removeItem(at: folder)
            throw error
        }
    }

    private func write(_ session: String?, to url: URL, date: Date, progress: @Sendable (Int, Int) -> Void) async throws -> Output {
        let infos = try await repository.sessions()
            .filter { session == nil || $0.sessionID == session }
            .sorted { ($0.startedAt, $0.sessionID) < ($1.startedAt, $1.sessionID) }
        let writer = try WebExportWriter(url: url, source: "iphone", date: date)
        var output = Output(url: url)
        var history: [SessionRows] = []
        var played: [PlayedSession] = []
        for (index, info) in infos.enumerated() {
            try Task.checkCancellation()
            progress(index, infos.count)
            guard let bundle = try? await repository.bundle(info.sessionID) else {
                output.unreadable += 1
                continue
            }
            if session == nil, !bundle.blocks.isEmpty { played.append(PlayedSession(bundle)) }
            guard bundle.strokes != nil else {
                output.withoutStrokes += 1
                continue
            }
            if session == nil { history.append(SessionRows(bundle)) }
            let web = await webSession(bundle)
            try writer.append(web)
            output.sessions += 1
            output.strokes += web.strokes.count
        }
        try Task.checkCancellation()
        progress(infos.count, infos.count)
        guard output.sessions > 0 else { throw output.unreadable > 0 ? Failure.unreadable : Failure.noStrokes }
        try writer.finish(answers: session == nil ? Self.answers(history, trials: trials, played: played) : nil)
        try Task.checkCancellation()
        return output
    }

    private func webSession(_ bundle: SessionBundle) async -> WebSession {
        let id = bundle.info.sessionID
        // A damaged file of the Watch costs the curves, not the session.
        let samples = bundle.info.measuresSwing ? (try? await repository.motion(id)) ?? [] : []
        await repository.releaseMotion()
        let isSynthetic = bundle.info.drill == "synthetic"
            || FileManager.default.fileExists(atPath: repository.folder(id).appendingPathComponent("truth.json").path)
        return WebSession(info: bundle.info, manifest: bundle.manifest, found: bundle.strokes?.strokes ?? [], events: bundle.events,
                          labels: bundle.labels, outcomes: bundle.outcomes, positions: bundle.positions, sync: bundle.sync,
                          blocks: bundle.blocks, samples: samples, synthetic: isSynthetic)
    }

    /// The same numbers as on the screens Trả lời and Thử nghiệm. `sessions`: every session with strokes, oldest first;
    /// `played`: every session with blocks.
    static func answers(_ sessions: [SessionRows], trials: [Trial], played: [PlayedSession]) -> WebAnswers {
        let miss = SessionRows.miss(sessions)
        let fatigue = SessionRows.fatigue(sessions)
        let answered = trials.sorted { $0.id < $1.id }.compactMap { trial -> WebTrial? in
            // As on the screen of a trial: a session whose blocks were all played again elsewhere does not count.
            let ids = Set(trial.runs.map(\.sessionID))
            let own = played.filter { item in
                ids.contains(item.session.info.sessionID) && item.session.blocks.contains { $0.trialID == trial.id }
            }
            guard !own.isEmpty else { return nil }
            let progress = TrialProgress.make(trial, sessions: own)
            return WebTrial(trialID: trial.id, title: trial.name, blocksDone: progress.ready, blocksPlanned: progress.planned,
                            report: progress.result?.report)
        }
        return WebAnswers(miss: WebMiss(miss.report, unverified: miss.unverified),
                          fatigue: WebFatigue(fatigue.report, unverified: fatigue.unverified), trials: answered)
    }

    /// The day on the player's calendar.
    static func fileName(_ date: Date) -> String {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "yyyy-MM-dd"
        return "tennis-\(formatter.string(from: date)).json"
    }
}
