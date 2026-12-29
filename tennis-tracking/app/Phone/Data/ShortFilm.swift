import Foundation
import TennisCore

/// A film without its rests, waiting beside the film it replaces. The app may be closed at any moment: until `ready` is there the old film counts,
/// and from then on the new one, even if only some of the files have moved.
struct ShortFilm: Sendable {
    let session: URL
    private var folder: URL { session.appendingPathComponent("short", isDirectory: true) }
    private var ready: URL { folder.appendingPathComponent("ready") }

    var video: URL { folder.appendingPathComponent(SessionStore.File.video) }
    var frames: URL { folder.appendingPathComponent(SessionStore.File.frames) }
    var film: URL { folder.appendingPathComponent(SessionStore.File.film) }

    func begin() throws {
        remove()
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        // People are on it, as on the film itself.
        SessionRepository.excludeFromBackup(folder)
    }

    func markReady() throws { try Data().write(to: ready) }
    func remove() { try? FileManager.default.removeItem(at: folder) }

    /// `false` when there was nothing to put in place.
    @discardableResult
    func install() throws -> Bool {
        guard FileManager.default.fileExists(atPath: ready.path) else {
            remove()
            return false
        }
        for file in [video, frames, film] where FileManager.default.fileExists(atPath: file.path) {
            // Replaces the old file in one step.
            guard rename(file.path, session.appendingPathComponent(file.lastPathComponent).path) == 0 else { throw CocoaError(.fileWriteUnknown) }
        }
        remove()
        return true
    }
}
