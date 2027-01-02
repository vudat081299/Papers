import Foundation
import TennisCore

/// A session as the web page gets it, in a file or over the network.
extension SessionRepository {
    /// `nil` until its strokes have been looked for; without a Watch, its plays. Throws when one of its files is damaged.
    nonisolated func webSession(_ bundle: SessionBundle, player: String = WebPlayer.id()) async throws -> WebSession? {
        let id = bundle.info.sessionID
        guard isReadyForWeb(id) else { return nil }
        let plays = try store.read(PlayFile.self, SessionStore.File.plays, session: id)
        // A damaged file of the Watch costs the curves, not the session. Without a manifest only the samples say when it began.
        let curves = await curves(bundle)
        let samples = bundle.manifest == nil && bundle.info.measuresSwing ? (try? store.motion(session: id)) ?? [] : []
        let isSynthetic = bundle.info.drill == "synthetic"
            || FileManager.default.fileExists(atPath: folder(id).appendingPathComponent("truth.json").path)
        return WebSession(info: bundle.info, player: player, manifest: bundle.manifest, found: bundle.strokes?.strokes ?? [],
                          events: bundle.events,
                          labels: bundle.labels, outcomes: bundle.outcomes, positions: bundle.positions, sync: bundle.sync,
                          blocks: bundle.blocks, samples: samples, synthetic: isSynthetic, film: bundle.film, plays: plays, curves: curves, filmed: bundle.everFilmed)
    }

    nonisolated func isReadyForWeb(_ id: String) -> Bool {
        func has(_ name: String) -> Bool { FileManager.default.fileExists(atPath: store.url(name, session: id).path) }
        if has(SessionStore.File.strokes) { return true }
        guard has(SessionStore.File.plays), !has(SessionStore.File.manifest) else { return false }
        return (try? store.read(FilmRecord.self, SessionStore.File.film, session: id))??.withoutWatch == true
    }

    /// Filmed without a Watch, and no film is left: its plays will never be found.
    nonisolated func hasNothingToSend(_ id: String) -> Bool {
        !isReadyForWeb(id) && VideoParts.films(in: folder(id)).isEmpty
            && (try? store.read(FilmRecord.self, SessionStore.File.film, session: id))??.withoutWatch == true
    }

    /// Its film, or what is known of it since the film was deleted.
    nonisolated func isFilmed(_ id: String) -> Bool { FileManager.default.fileExists(atPath: store.url(SessionStore.File.film, session: id).path) }

    nonisolated func exists(_ id: String) -> Bool { FileManager.default.fileExists(atPath: folder(id).path) }

    /// Changes with every file that `webSession` reads, and with the app that reads them, without opening one.
    nonisolated func fingerprint(_ id: String, schema: Int = TennisConfig.webSchema) -> String {
        // Films, the fast samples and the log change without changing a number on the web; the curves only repeat what is in the samples.
        // Frame times say which strokes are filmed. They are there before the strokes get their time in the film, and leaving out rests changes film.json.
        let left: Set<String> = ["mov", "aside", "tmp", "tfrm", "tjlt", "txt"]
        let keys: Set<URLResourceKey> = [.fileSizeKey, .contentModificationDateKey, .isRegularFileKey]
        let folder = folder(id)
        var parts = ["\(schema) \(Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "")"]
        let walker = FileManager.default.enumerator(at: folder, includingPropertiesForKeys: Array(keys))
        while let url = walker?.nextObject() as? URL {
            guard !left.contains(url.pathExtension), url.lastPathComponent != SessionStore.File.curves,
                  let values = try? url.resourceValues(forKeys: keys), values.isRegularFile == true else { continue }
            let place = url.pathComponents.suffix(url.pathComponents.count - folder.pathComponents.count).joined(separator: "/")
            parts.append("\(place) \(values.fileSize ?? 0) \(values.contentModificationDate?.timeIntervalSince1970 ?? 0)")
        }
        return CloudData.hash(parts.sorted().joined(separator: "\n"))
    }

    /// The first account that sends a session keeps it.
    func claim(_ id: String, for userID: String) throws { try updateWork(id) { $0.owner = $0.owner ?? userID } }

    /// The account is gone, so the next one may send its sessions.
    func release(owner userID: String) throws {
        // One whose notes cannot be read is not sent anyway.
        for info in try sessions() where (try? work(info.sessionID))?.owner == userID { try updateWork(info.sessionID) { ($0.owner, $0.told) = (nil, []) } }
    }
}
