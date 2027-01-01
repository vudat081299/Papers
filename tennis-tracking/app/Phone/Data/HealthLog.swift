import Foundation
import TennisCore

/// The effort of every session, counted once and kept for as long as the app runs: reading where the player stood takes a while.
actor HealthLog {
    private struct Entry {
        let fingerprint: String
        let hrMax: Int?
        let health: SessionHealth
    }

    private let repository: SessionRepository
    private var entries: [String: Entry] = [:]

    init(repository: SessionRepository) { self.repository = repository }

    /// `nil` when the session cannot be read.
    func health(of id: String, hrMax: Int?) async -> SessionHealth? {
        let fingerprint = repository.fingerprint(id)
        if let entry = entries[id], entry.fingerprint == fingerprint, entry.hrMax == hrMax { return entry.health }
        guard let bundle = try? await repository.bundle(id) else { return nil }
        let health = SessionHealth(manifest: bundle.manifest, film: bundle.film, positions: bundle.positions, sync: bundle.sync, startT: bundle.startT, hrMax: hrMax)
        entries[id] = Entry(fingerprint: fingerprint, hrMax: hrMax, health: health)
        return health
    }
}
