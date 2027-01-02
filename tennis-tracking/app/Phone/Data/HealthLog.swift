import Foundation
import TennisCore

/// The effort of every session, counted once and kept for as long as the app runs: reading where the player stood takes a while.
actor HealthLog {
    private struct Entry {
        let version: String
        let hrMax: Int?
        let health: SessionHealth
    }

    private let library: SessionLibrary
    private var entries: [String: Entry] = [:]

    init(library: SessionLibrary) { self.library = library }

    /// `nil` when the session cannot be read.
    func health(of id: String, hrMax: Int?) async -> SessionHealth? {
        let version = await library.version(id)
        if let entry = entries[id], entry.version == version, entry.hrMax == hrMax { return entry.health }
        guard let bundle = try? await library.bundle(id) else { return nil }
        let health = bundle.copy.map { SessionHealth(web: $0, hrMax: hrMax) }
            ?? SessionHealth(manifest: bundle.manifest, film: bundle.film, positions: bundle.positions, sync: bundle.sync, startT: bundle.startT, hrMax: hrMax)
        entries[id] = Entry(version: version, hrMax: hrMax, health: health)
        return health
    }
}
