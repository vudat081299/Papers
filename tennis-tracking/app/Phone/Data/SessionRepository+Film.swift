import Foundation
import TennisCore

/// `film.json`: what the camera was asked to do, over all the times a session was filmed.
extension SessionRepository {
    /// Start was pressed at `now`, on the video clock. A session that is filmed again goes on with what it has, and the time since then was a break.
    @discardableResult
    func openFilm(_ new: FilmRecord, session id: String) throws -> FilmRecord {
        var film = new
        if let old = try filmRecord(id) {
            film.fromT = min(old.fromT, new.fromT)
            film.toT = max(old.toT, new.toT)
            // Its parts are joined, so they are all made the way of the first one.
            (film.device, film.keeps) = (old.device, old.keeps)
            film.options = old.options ?? CaptureOptions()
            if old.withoutWatch != true { film.withoutWatch = nil }
            let away = max(0, new.fromT - old.toT)
            if away > 0 || old.pausedS != nil { film.pausedS = (old.pausedS ?? 0) + away }
        } else if let first = try frames(id).first {
            film.fromT = min(first, new.fromT)
        }
        try write(film, SessionStore.File.film, session: id)
        return film
    }

    /// Filming went on at least until `time`, also when its last pictures were left out. `pausedS`: how long the player had paused it in all.
    func extendFilm(_ id: String, to time: Double, pausedS: Double? = nil) throws {
        guard let old = try filmRecord(id) else { return }
        var film = old
        film.toT = max(old.toT, time)
        if let pausedS, pausedS > 0 { film.pausedS = pausedS }
        if film != old { try write(film, SessionStore.File.film, session: id) }
    }

    /// The app was closed while it filmed: Stop was never pressed, and the last picture is the best that is known.
    func endFilmAtLastFrame(_ id: String) throws {
        let folder = folder(id)
        guard let last = VideoParts.existing(in: folder).compactMap({ VideoParts.times($0, in: folder).last }).max() else { return }
        try extendFilm(id, to: last)
    }

    /// The film that waits in `short/` takes its place, or goes when it was not finished. Also at launch: whatever the app was doing when it was
    /// closed is done again from the start, and doing it twice changes nothing. `step`: see `ShortFilm.moveIntoPlace`.
    func useShortFilm(_ id: String, step: @Sendable () throws -> Void = {}) throws {
        let folder = folder(id)
        let short = ShortFilm(session: folder)
        try VideoParts.finishSwap(in: folder, step: step)
        guard let deletes = short.deletes else { return short.remove() }
        try short.moveIntoPlace(step: step)
        if !deletes.isEmpty {
            try startOver(id, step: step)
            for part in deletes { try VideoParts.remove(part, in: folder, step: step) }
        }
        try short.finish(step: step)
        excludeVideoFromBackup(id)
    }

    /// Another film is the main one now, so what was seen and heard in the old one no longer counts. The player's answers stay.
    private func startOver(_ id: String, step: () throws -> Void = {}) throws {
        for name in [SessionStore.File.plays, SessionStore.File.positions] { try remove(name, id, step: step) }
        if let sync = try store.read(SyncRecord.self, SessionStore.File.sync, session: id), sync.status == .failed {
            try remove(SessionStore.File.sync, id, step: step)
        }
        try updateWork(id) {
            $0.restartPositions()
            $0.joinRefused = nil
        }
        try step()
    }

    private func remove(_ name: String, _ id: String, step: () throws -> Void) throws {
        let file = store.url(name, session: id)
        guard FileManager.default.fileExists(atPath: file.path) else { return }
        try FileManager.default.removeItem(at: file)
        try step()
    }

    // MARK: Several parts

    func films(_ id: String) -> [Int] { VideoParts.films(in: folder(id)) }

    /// What follows once the parts of a film were looked at.
    func settleParts(_ id: String, _ plan: JoinPlan) throws {
        switch plan {
        case .nothing: break
        case .join: try useShortFilm(id)
        case .single(let part, let deletes):
            // The empty ones first: the other gets a new name.
            for empty in deletes { try VideoParts.remove(empty, in: folder(id)) }
            try makeMain(part, id)
        case .keep(let refusal):
            if let longest = VideoParts.longest(in: folder(id)) { try makeMain(longest, id) }
            try updateWork(id) { $0.joinRefused = refusal }
        }
    }

    private func makeMain(_ part: Int, _ id: String) throws {
        guard part != 1 else { return }
        try startOver(id)
        try VideoParts.promote(part, in: folder(id))
        excludeVideoFromBackup(id)
    }

    /// The player freed some room, or hopes that a part can be read now.
    func joinAgain(_ id: String) throws { try updateWork(id) { $0.joinRefused = nil } }

    /// The newest session this phone filmed. One the Watch recorded alone since then does not count.
    func lastFilm() throws -> LastFilm? {
        for info in try sessions() {
            guard let film = try? filmRecord(info.sessionID), let work = try? work(info.sessionID) else { continue }
            guard let end = work.stoppedAt ?? work.clock.map({ film.toT + $0.offset }) else { return nil }
            return LastFilm(info: info, endedAt: end, hasRoomForParts: VideoParts.next(in: folder(info.sessionID)) != nil,
                            isWithoutWatch: film.withoutWatch == true, isRemoved: work.videoRemoved)
        }
        return nil
    }

    /// Something of the Watch is here, even if its list has not arrived.
    func hasMotionFiles(_ id: String) -> Bool {
        let motion = motionProgress(id)
        return motion.received > 0 || motion.total != nil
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
