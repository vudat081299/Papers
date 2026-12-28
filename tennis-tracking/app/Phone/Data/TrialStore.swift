import Foundation
import TennisCore

actor TrialStore {
    private let url: URL

    init(url: URL) { self.url = url }

    func load() throws -> [Trial] { try TennisJSON.readIfPresent([Trial].self, from: url) ?? [] }

    func save(_ trial: Trial) throws -> [Trial] {
        var trials = try load().filter { $0.id != trial.id }
        trials.append(trial)
        trials.sort { $0.createdAt > $1.createdAt }
        try write(trials)
        return trials
    }

    func delete(_ id: String) throws -> [Trial] {
        let trials = try load().filter { $0.id != id }
        try write(trials)
        return trials
    }

    /// A merged session changes its id; blocks played in it must follow.
    func renameSession(_ old: String, to new: String) throws -> [Trial] {
        var trials = try load()
        for t in trials.indices {
            for r in trials[t].runs.indices where trials[t].runs[r].sessionID == old { trials[t].runs[r].sessionID = new }
        }
        try write(trials)
        return trials
    }

    /// Blocks of a deleted session have to be played again.
    func forgetSession(_ id: String) throws -> [Trial] {
        var trials = try load()
        for index in trials.indices { trials[index].runs.removeAll { $0.sessionID == id } }
        try write(trials)
        return trials
    }

    private func write(_ trials: [Trial]) throws {
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try TennisJSON.write(trials, to: url)
    }
}
