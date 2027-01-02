import Foundation
import TennisCore

/// What the player said about a session somewhere else, put into its files (SPEC section 8).
extension SessionRepository {
    struct Taken {
        /// Fingerprints of the files when it began and when it was over, with nothing of anybody else in between.
        var before: String
        var after: String
        /// For the server, once the session has been sent.
        var settled: [StrokeEdit] = []
        var hasChanged = false
        /// See `RowMerge`.
        var isAhead = false
    }

    private struct Strokes {
        let found: [StrokeEvent]
        let labels: [StrokeLabel]
        let outcomes: [OutcomeRecord]
        /// Zero of the times on the web, see `WebEffort`.
        let startT: Double
    }

    /// `nil` for a session without a Watch.
    private func strokes(_ id: String) throws -> Strokes? {
        guard let found = try store.read(StrokeFile.self, SessionStore.File.strokes, session: id)?.strokes else { return nil }
        let labels = try store.read([StrokeLabel].self, SessionStore.File.labels, session: id) ?? []
        let outcomes = try store.read([OutcomeRecord].self, SessionStore.File.outcomes, session: id) ?? []
        let manifest = try store.read(MotionManifest.self, SessionStore.File.manifest, session: id)
        return Strokes(found: found, labels: labels, outcomes: outcomes,
                       startT: manifest?.firstT ?? (found.map(\.tWatch) + labels.filter { !$0.deleted }.map(\.tWatch)).min() ?? 0)
    }

    /// Corrections of the web page that no phone has taken yet.
    func take(_ edits: [StrokeEdit], session id: String) throws -> Taken {
        var taken = Taken(before: fingerprint(id), after: "")
        if let old = try strokes(id) {
            let work = try work(id)
            let merge = EditMerge(edits, strokes: old.found, labels: old.labels, outcomes: old.outcomes, startT: old.startT, told: work.told,
                                  done: work.edits, clashes: work.clashes)
            taken.hasChanged = try write(merge.labels, merge.outcomes, merge.clashes, over: old, session: id) { $0.edits = merge.done }
            taken.settled = merge.settled
        }
        taken.after = fingerprint(id)
        return taken
    }

    /// The session as another phone, or this one before it lost its files, left it on the web.
    func adopt(_ web: WebSession, session id: String) throws -> Taken {
        var taken = Taken(before: fingerprint(id), after: "")
        if let old = try strokes(id) {
            let work = try work(id)
            let merge = RowMerge(web, told: work.told, strokes: old.found, labels: old.labels, outcomes: old.outcomes, startT: old.startT, clashes: work.clashes)
            taken.hasChanged = try write(merge.labels, merge.outcomes, merge.clashes, over: old, session: id) { $0.told = [web.words] }
            taken.isAhead = merge.isAhead
        }
        if let drill = web.drill, try info(id)?.drill == nil {
            try updateInfo(id) { $0.drill = drill }
            taken.hasChanged = true
        }
        taken.after = fingerprint(id)
        return taken
    }

    /// In this order a merge that is cut off half-way is done again to the same end: first what gives way, last `done`, that it is done.
    private func write(_ labels: [StrokeLabel], _ outcomes: [OutcomeRecord], _ clashes: [EditMerge.Clash], over old: Strokes, session id: String,
                       done: @Sendable (inout SessionWork) -> Void) throws -> Bool {
        let hasClashes = try work(id).clashes != clashes
        if hasClashes { try updateWork(id) { $0.clashes = clashes } }
        if labels != old.labels { try store.write(labels, SessionStore.File.labels, session: id) }
        if outcomes != old.outcomes { try store.write(outcomes, SessionStore.File.outcomes, session: id) }
        try updateWork(id, done)
        return hasClashes || labels != old.labels || outcomes != old.outcomes
    }

    /// Before a row goes out: its answer may never come.
    func offer(_ words: [StrokeWord], session id: String) throws {
        try updateWork(id) { work in
            if work.told.isEmpty { work.told = [[]] }
            if !work.told.contains(words) { work.told.append(words) }
        }
    }

    /// The files, or the row, are not those of the last agreement any more: what is missing now was not taken back by the player.
    func forgetAgreement(_ id: String) throws { try updateWork(id) { ($0.told, $0.edits, $0.clashes) = ([], [:], []) } }

    /// The row says exactly this.
    func agree(on words: [StrokeWord], session id: String) throws { try updateWork(id) { $0.told = [words] } }
}
