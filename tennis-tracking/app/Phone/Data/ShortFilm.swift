import Foundation
import TennisCore

/// A film without its rests, or one made of several parts, waiting beside what it replaces. The app may be closed at any moment: until `ready` is there the old film counts,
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

    /// `parts`: what the new film holds too, so they go once it is in place. Never the main one, which it replaces.
    func markReady(deleting parts: [Int] = []) throws {
        precondition(!parts.contains(1))
        try Data(parts.map(String.init).joined(separator: " ").utf8).write(to: ready, options: .atomic)
    }

    func remove() { try? FileManager.default.removeItem(at: folder) }

    /// `nil` while the film is not finished; empty for one that replaces the main film alone.
    var deletes: [Int]? { (try? String(contentsOf: ready, encoding: .utf8)).map { $0.split(separator: " ").compactMap { Int($0) } } }

    /// First of all: the new film in place of the old one. `step`: told after every change on the disk, so that a test can end the app there.
    func moveIntoPlace(step: () throws -> Void = {}) throws {
        for file in [video, frames, film] where FileManager.default.fileExists(atPath: file.path) {
            // Replaces the old file in one step.
            guard rename(file.path, session.appendingPathComponent(file.lastPathComponent).path) == 0 else { throw CocoaError(.fileWriteUnknown) }
            try step()
        }
    }

    /// Last of all. Without `ready` nothing here counts any more, even if the rest is still there.
    func finish(step: () throws -> Void = {}) throws {
        try FileManager.default.removeItem(at: ready)
        try step()
        remove()
        try step()
    }
}
