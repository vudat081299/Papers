import Foundation
import TennisCore

/// `film.json`: what the camera was asked to do, over all the times a session was filmed.
extension SessionRepository {
    /// Start was pressed at `now`, on the video clock. A session that is filmed again goes on with what it has.
    func openFilm(_ new: FilmRecord, session id: String) throws {
        var film = new
        if let old = try filmRecord(id) {
            film.fromT = min(old.fromT, new.fromT)
            film.toT = max(old.toT, new.toT)
            // Once something was left out, that stays true of the session.
            if old.keeps == .plays { film.keeps = .plays }
            if old.withoutWatch != true { film.withoutWatch = nil }
        } else if let first = try frames(id).first {
            film.fromT = min(first, new.fromT)
        }
        try write(film, SessionStore.File.film, session: id)
    }

    /// Filming went on at least until `time`, also when its last pictures were left out.
    func extendFilm(_ id: String, to time: Double) throws {
        guard var film = try filmRecord(id), time > film.toT else { return }
        film.toT = time
        try write(film, SessionStore.File.film, session: id)
    }

    /// The app was closed while it filmed: Stop was never pressed, and the last picture is the best that is known.
    func endFilmAtLastFrame(_ id: String) throws {
        let folder = folder(id)
        guard let last = VideoParts.existing(in: folder).compactMap({ VideoParts.times($0, in: folder).last }).max() else { return }
        try extendFilm(id, to: last)
    }

    /// Also at launch, for one that was ready when the app was closed.
    func useShortFilm(_ id: String) throws {
        if try ShortFilm(session: folder(id)).install() { excludeVideoFromBackup(id) }
    }

    /// See `SessionBundle.isFilmOnly`.
    func isFilmOnly(_ id: String) -> Bool {
        !FileManager.default.fileExists(atPath: store.url(SessionStore.File.manifest, session: id).path) && (try? filmRecord(id))??.withoutWatch == true
    }

    /// The Watch was to record too but never did; the player goes on with the film alone.
    func doWithoutWatch(_ id: String) throws {
        guard var film = try filmRecord(id) else { throw CocoaError(.fileNoSuchFile) }
        film.withoutWatch = true
        try write(film, SessionStore.File.film, session: id)
    }

    func filmRecord(_ id: String) throws -> FilmRecord? { try store.read(FilmRecord.self, SessionStore.File.film, session: id) }
}
