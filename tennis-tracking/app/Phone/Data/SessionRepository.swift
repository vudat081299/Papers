import Foundation
import TennisCore

/// The only way the app touches session folders. An actor, so two edits of one file never cross.
actor SessionRepository {
    nonisolated let store: SessionStore
    private let workFolder: URL
    private var deletions: DeletedSessions
    private var motionCache: (id: String, samples: [MotionSample])?

    init(sessions: URL, work: URL) {
        store = SessionStore(root: sessions)
        workFolder = work
        deletions = DeletedSessions(url: work.appendingPathComponent("deleted.json"))
    }

    static func onDevice() throws -> SessionRepository {
        let files = FileManager.default
        var sessions = try files.url(for: .documentDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
            .appendingPathComponent("Sessions", isDirectory: true)
        let work = try files.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
            .appendingPathComponent("SessionWork", isDirectory: true)
        try files.createDirectory(at: sessions, withIntermediateDirectories: true)
        try files.createDirectory(at: work, withIntermediateDirectories: true)
        // Labels, results and wrist motion cannot be made again, so they belong in a backup.
        var values = URLResourceValues()
        values.isExcludedFromBackup = false
        try sessions.setResourceValues(values)
        let repository = SessionRepository(sessions: sessions, work: work)
        for id in (try? files.contentsOfDirectory(atPath: sessions.path)) ?? [] { repository.excludeVideoFromBackup(id) }
        return repository
    }

    /// Videos of other people must not leave the device through a cloud backup.
    /// Everything else in the folder is kept in it.
    nonisolated func excludeVideoFromBackup(_ id: String) {
        let files = (try? FileManager.default.contentsOfDirectory(at: folder(id), includingPropertiesForKeys: nil)) ?? []
        for file in files where ["mov", "aside", "tmp"].contains(file.pathExtension) { Self.excludeFromBackup(file) }
    }

    nonisolated static func excludeFromBackup(_ url: URL) {
        guard FileManager.default.fileExists(atPath: url.path) else { return }
        var (url, values) = (url, URLResourceValues())
        values.isExcludedFromBackup = true
        try? url.setResourceValues(values)
    }

    nonisolated func videoURL(_ id: String) -> URL { store.url(SessionStore.File.video, session: id) }
    nonisolated func folder(_ id: String) -> URL { store.directory(id) }

    // MARK: Reading

    func sessions() throws -> [SessionInfo] { try store.list() }

    func info(_ id: String) throws -> SessionInfo? {
        try store.read(SessionInfo.self, SessionStore.File.session, session: id)
    }

    func bundle(_ id: String) throws -> SessionBundle {
        guard let info = try info(id) else { throw CocoaError(.fileNoSuchFile) }
        var bundle = SessionBundle(info: info)
        bundle.manifest = try read(MotionManifest.self, SessionStore.File.manifest, id)
        bundle.film = try read(FilmRecord.self, SessionStore.File.film, id)
        bundle.hasVideo = FileManager.default.fileExists(atPath: videoURL(id).path)
        bundle.filmParts = films(id).count
        bundle.frames = try frames(id)
        bundle.calibrations = try read([CalibrationRecord].self, SessionStore.File.calibration, id) ?? []
        bundle.plays = try read(PlayFile.self, SessionStore.File.plays, id)
        bundle.sync = try read(SyncRecord.self, SessionStore.File.sync, id)
        bundle.strokes = try read(StrokeFile.self, SessionStore.File.strokes, id)
        bundle.labels = try read([StrokeLabel].self, SessionStore.File.labels, id) ?? []
        bundle.outcomes = try read([OutcomeRecord].self, SessionStore.File.outcomes, id) ?? []
        bundle.positions = try read([PositionRecord].self, SessionStore.File.positions, id) ?? []
        bundle.blocks = try read([BlockRecord].self, SessionStore.File.blocks, id) ?? []
        bundle.work = try work(id)
        bundle.events = ((bundle.strokes?.strokes ?? []) + (try manualStrokes(bundle))).sorted { $0.tWatch < $1.tWatch }
        return bundle
    }

    private func manualStrokes(_ bundle: SessionBundle) throws -> [StrokeEvent] {
        let found = Set((bundle.strokes?.strokes ?? []).map(\.eventID))
        let added = bundle.labels.filter { !found.contains($0.eventID) && !$0.deleted }
        let id = bundle.info.sessionID
        var peaks = bundle.work.manualPeaks
        let events = try added.map { label -> StrokeEvent in
            let known = peaks[label.eventID]
            let reach = TennisConfig.swingHalfWindow
            let samples = known == nil ? try motion(id, from: label.tWatch - reach, to: label.tWatch + reach) : []
            var event = StrokeEvent.manual(label, samples: samples, sync: bundle.sync)
            if let known { event.peakDPS = known } else { peaks[label.eventID] = event.peakDPS }
            return event
        }
        if peaks != bundle.work.manualPeaks {
            let updated = peaks
            try updateWork(id) { $0.manualPeaks = updated }
        }
        return events
    }

    /// Whole session folder in bytes.
    func size(_ id: String) -> Int64 {
        guard let walker = FileManager.default.enumerator(at: folder(id), includingPropertiesForKeys: [.fileSizeKey]) else { return 0 }
        var total: Int64 = 0
        while let url = walker.nextObject() as? URL {
            total += Int64((try? url.resourceValues(forKeys: [.fileSizeKey]))?.fileSize ?? 0)
        }
        return total
    }

    func frames(_ id: String) throws -> [Double] {
        let url = store.url(SessionStore.File.frames, session: id)
        guard FileManager.default.fileExists(atPath: url.path) else { return [] }
        return try FrameTimes.decode(Data(contentsOf: url))
    }

    func motion(_ id: String) throws -> [MotionSample] {
        if let motionCache, motionCache.id == id { return motionCache.samples }
        let samples = try store.motion(session: id)
        motionCache = (id, samples)
        return samples
    }

    /// Motion samples between two Watch times, for one clip.
    func motion(_ id: String, from start: Double, to end: Double) throws -> [MotionSample] {
        let samples = try motion(id)
        let lower = samples.partitioningIndex { $0.t >= start }
        let upper = samples.partitioningIndex { $0.t > end }
        return lower < upper ? Array(samples[lower..<upper]) : []
    }

    /// Every chunk the manifest promises is on disk. The contents were checked when they arrived.
    func hasAllMotion(_ id: String) -> Bool {
        guard let manifest = try? read(MotionManifest.self, SessionStore.File.manifest, id), !manifest.chunks.isEmpty else { return false }
        return manifest.chunks.allSatisfy {
            FileManager.default.fileExists(atPath: store.url(SessionStore.File.chunk($0.index), session: id).path)
        }
    }

    /// `total` is `nil` until the manifest has arrived.
    func motionProgress(_ id: String) -> (received: Int, total: Int?) {
        let motion = folder(id).appendingPathComponent("motion", isDirectory: true)
        let files = (try? FileManager.default.contentsOfDirectory(atPath: motion.path)) ?? []
        let manifest = try? read(MotionManifest.self, SessionStore.File.manifest, id)
        return (files.filter { $0.hasSuffix(".tmot") }.count, manifest?.chunks.count)
    }

    /// What was read last, if it is this recording.
    func motionAtHand(_ id: String) -> [MotionSample]? { motionCache.flatMap { $0.id == id ? $0.samples : nil } }

    func releaseMotion() { motionCache = nil }

    // MARK: Writing

    func create(_ info: SessionInfo) throws {
        // Its folder may have gone without `delete`, and nothing of what it said is in the new one.
        if !FileManager.default.fileExists(atPath: store.url(SessionStore.File.session, session: info.sessionID).path) {
            do { try forgetAgreement(info.sessionID) } catch { Log.fail(.data, "forget what a lost session said", error) }
        }
        try store.write(info, SessionStore.File.session, session: info.sessionID)
        // Deleted before, and the Watch brought it back.
        do { try deletions.remove(info.sessionID) } catch { Log.fail(.data, "note that a session is back", error) }
    }

    /// Reads, changes and writes `session.json` in one turn, because the player, the camera and the Watch all edit it.
    func updateInfo(_ id: String, _ change: @Sendable (inout SessionInfo) -> Void) throws {
        guard let old = try info(id) else { throw CocoaError(.fileNoSuchFile) }
        var new = old
        change(&new)
        if new != old { try create(new) }
    }

    /// The hands stay as the player chose them here.
    func noteWatch(_ watch: SessionInfo, session id: String) throws { try updateInfo(id) { $0.watchModel = watch.watchModel } }

    func write<T: Encodable & Sendable>(_ value: T, _ name: String, session: String) throws {
        try store.write(value, name, session: session)
    }

    /// `data`: as received, because the ack carries its checksum. A session that went on after it was closed sends
    /// a second manifest, and then its strokes have to be found again.
    func saveManifest(_ data: Data, session id: String) throws {
        let url = store.url(SessionStore.File.manifest, session: id)
        if let old = try? Data(contentsOf: url), old != data {
            try updateWork(id) {
                $0.namesStale = true
                $0.manualPeaks = [:]
            }
        }
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: url, options: .atomic)
        try? FileManager.default.removeItem(at: store.url(SessionStore.File.curves, session: id))
        releaseMotion()
    }

    /// `bundle`: what the strokes were worked out from. When the recording or the hands changed meanwhile, they stay stale.
    func saveStrokes(_ file: StrokeFile, hands: HandVerdict? = nil, from bundle: SessionBundle) throws {
        let id = bundle.info.sessionID
        try store.write(file, SessionStore.File.strokes, session: id)
        let isCurrent = try info(id) == bundle.info && read(MotionManifest.self, SessionStore.File.manifest, id) == bundle.manifest
        let hasMoved = bundle.strokes.map { $0.strokes.map(\.tWatch) != file.strokes.map(\.tWatch) } ?? false
        let old = Set(bundle.strokes?.strokes.map(\.eventID) ?? []), new = Set(file.strokes.map(\.eventID))
        try updateWork(id) {
            $0.orphans = $0.orphans.union(old).subtracting(new)
            if isCurrent { $0.namesStale = false }
            $0.hands = hands
            if hasMoved { $0.restartPositions() }
        }
    }

    func appendCalibration(_ record: CalibrationRecord, session: String) throws {
        var records = try read([CalibrationRecord].self, SessionStore.File.calibration, session) ?? []
        records.append(record)
        try store.write(records, SessionStore.File.calibration, session: session)
    }

    /// The phone no longer stands where it stood, so from `time` on nobody knows where the lines are. `settled`: since when it stands still again.
    func forgetLines(from time: Double, settled: Double? = nil, because reason: String = CalibrationRecord.reopened, session id: String) throws {
        let last = try read([CalibrationRecord].self, SessionStore.File.calibration, id)?.last(where: \.hasLines)
        try appendCalibration(CalibrationRecord(unknown: reason, from: time, settledT: settled ?? time, like: last), session: id)
    }

    /// The player sees that at `time` the lines from before an alarm still fit.
    func keepLines(at time: Double, session id: String) throws {
        let restored = CalibrationSpans(try read([CalibrationRecord].self, SessionStore.File.calibration, id) ?? []).restored(at: time)
        guard let first = restored.first else { throw CocoaError(.fileWriteUnknown) }
        for record in restored { try appendCalibration(record, session: id) }
        try updateWork(id) { $0.locateAgain(from: first.validFrom) }
    }

    /// A calibration for a film that is already analysed makes every later position wrong, so those are worked out again.
    /// `record.validFrom`: the moment of the picture the lines were marked on; from when on they hold is worked out here.
    func recalibrate(_ record: CalibrationRecord, session id: String) throws {
        let old = try read([CalibrationRecord].self, SessionStore.File.calibration, id) ?? []
        guard let validFrom = CalibrationSpans(old).validFrom(markedAt: record.validFrom) else { throw CocoaError(.fileWriteUnknown) }
        var new = record
        new.validFrom = validFrom
        try appendCalibration(new, session: id)
        // The earliest one also holds for everything before it.
        let isEarliest = !old.contains { $0.validFrom <= validFrom }
        try updateWork(id) { $0.locateAgain(from: isEarliest ? -.infinity : validFrom) }
    }

    func saveLabel(_ label: StrokeLabel, session: String) throws -> [StrokeLabel] { try saveLabels([label], session: session) }

    @discardableResult
    func saveLabels(_ new: [StrokeLabel], session: String) throws -> [StrokeLabel] {
        try expect(session)
        let ids = Set(new.map(\.eventID))
        var labels = try read([StrokeLabel].self, SessionStore.File.labels, session) ?? []
        labels.removeAll { ids.contains($0.eventID) }
        labels += new
        labels.sort { $0.tWatch < $1.tWatch }
        try store.write(labels, SessionStore.File.labels, session: session)
        settle(ids, StrokeEdit.Field.kind, session: session)
        return labels
    }

    func removeLabel(_ eventID: String, session: String) throws -> [StrokeLabel] {
        try expect(session)
        var labels = try read([StrokeLabel].self, SessionStore.File.labels, session) ?? []
        labels.removeAll { $0.eventID == eventID }
        try store.write(labels, SessionStore.File.labels, session: session)
        settle([eventID], StrokeEdit.Field.kind, session: session)
        return labels
    }

    /// `nil` clears a result that was recorded by mistake.
    func saveOutcome(_ outcome: ShotOutcome?, eventID: String, tWatch: Double, session: String) throws -> [OutcomeRecord] {
        try saveOutcomes(outcome, [(eventID, tWatch)], session: session)
    }

    /// The same result for several strokes, written once.
    func saveOutcomes(_ outcome: ShotOutcome?, _ strokes: [(eventID: String, tWatch: Double)], session: String) throws -> [OutcomeRecord] {
        try expect(session)
        let ids = Set(strokes.map(\.eventID))
        var outcomes = try read([OutcomeRecord].self, SessionStore.File.outcomes, session) ?? []
        outcomes.removeAll { ids.contains($0.eventID) }
        if let outcome { outcomes += strokes.map { OutcomeRecord(eventID: $0.eventID, tWatch: $0.tWatch, outcome: outcome) } }
        try store.write(outcomes, SessionStore.File.outcomes, session: session)
        settle(ids, StrokeEdit.Field.outcome, session: session)
        return outcomes
    }

    /// A file written for a session that is only a copy from the web would make a folder, and that would pass for its recording.
    private func expect(_ id: String) throws {
        guard try info(id) != nil else { throw CocoaError(.fileNoSuchFile) }
    }

    /// The player has just said what holds for these strokes.
    private func settle(_ strokes: Set<String>, _ field: String, session id: String) {
        @Sendable func isSettled(_ clash: EditMerge.Clash) -> Bool { clash.field == field && strokes.contains(clash.strokeID) }
        guard let work = try? work(id), work.clashes.contains(where: isSettled) else { return }
        do { try updateWork(id) { $0.clashes.removeAll(where: isSettled) } } catch { Log.fail(.data, "settle a stroke that two places say differently", error) }
    }

    /// A clock set by hand. `sync.json` is never recomputed while its status is not `failed`.
    func setClock(_ sync: SyncRecord, session id: String) throws {
        let bundle = try bundle(id)
        let old = bundle.sync.flatMap { $0.status == .failed ? nil : $0 }
        var found = bundle.strokes
        if let old {
            let moved = ManualClock.moveAdded(labels: bundle.labels, outcomes: bundle.outcomes, strokes: found?.strokes ?? [],
                                              orphans: bundle.work.orphans, from: old, to: sync)
            if moved.labels != bundle.labels { try store.write(moved.labels, SessionStore.File.labels, session: id) }
            if moved.outcomes != bundle.outcomes { try store.write(moved.outcomes, SessionStore.File.outcomes, session: id) }
        }
        if let strokes = found?.strokes {
            found?.strokes = strokes.map { stroke in
                var stroke = stroke
                stroke.tVideo = sync.toVideo(stroke.tWatch)
                return stroke
            }
            try store.write(found, SessionStore.File.strokes, session: id)
        }
        try store.write(sync, SessionStore.File.sync, session: id)
        // At both ends, because the old match may have had another rate.
        let shift = old.flatMap { old in [bundle.startT, bundle.manifest?.lastT ?? bundle.startT].map { abs(old.toVideo($0) - sync.toVideo($0)) }.max() } ?? .infinity
        try updateWork(id) { work in
            work.syncFailure = nil
            work.manualPeaks = [:]
            if shift > TennisConfig.syncMaxHoldout { work.restartPositions() }
        }
    }

    /// Corrects which hand held the racket and which wore the Watch. Names are worked out again; labels stay.
    func setHands(racket: Hand, watch: Hand, session id: String) throws {
        if let old = try info(id), old.racketHand != racket { mirrorRolls(id) }
        try updateInfo(id) {
            $0.racketHand = racket
            $0.watchWrist = watch
        }
        try updateWork(id) {
            $0.namesStale = true
            $0.hands = nil
            $0.handsConfirmed = false
        }
    }

    /// The app was closed while it filmed. `seconds`: how long a film can be played.
    func closeInterrupted(_ id: String, seconds: @Sendable (URL) async throws -> Double) async throws {
        await VideoParts.repair(in: folder(id), seconds: seconds)
        try endFilmAtLastFrame(id)
        try updateWork(id) {
            $0.recordingOpen = false
            $0.stopReason = "App bị đóng đột ngột khi đang quay. Phần đã lưu vẫn dùng được."
        }
    }

    func answerWearer(_ replies: [WearerReply], session id: String) throws {
        var positions = try read([PositionRecord].self, SessionStore.File.positions, id) ?? []
        var work = try work(id)
        WearerReply.apply(replies, to: &work, positions: &positions)
        try store.write(positions, SessionStore.File.positions, session: id)
        try saveWork(work, id)
    }

    /// See `SessionWork.denyWearer`.
    func denyWearer(at tVideo: Double, session id: String) throws -> Double {
        var positions = try read([PositionRecord].self, SessionStore.File.positions, id) ?? []
        var work = try work(id)
        let place = work.denyWearer(at: tVideo, positions: &positions)
        try store.write(positions, SessionStore.File.positions, session: id)
        try saveWork(work, id)
        return place
    }

    func appendBlock(_ block: BlockRecord, session: String) throws {
        var blocks = try read([BlockRecord].self, SessionStore.File.blocks, session) ?? []
        blocks.removeAll { $0.blockID == block.blockID }
        blocks.append(block)
        try store.write(blocks, SessionStore.File.blocks, session: session)
    }

    func delete(_ id: String) throws {
        // Before the folder goes: without the note the row on the web would stay.
        let isNoted = (try? deletions.add([id])) != nil
        do { try store.delete(session: id) } catch {
            try? deletions.remove(id)
            throw error
        }
        if motionCache?.id == id { motionCache = nil }
        try? FileManager.default.removeItem(at: workURL(id))
        // The disk was full; now there is room.
        if !isNoted { do { _ = try deletions.ids() } catch { Log.fail(.data, "note a deleted session", error) } }
    }

    /// Deleted here, and the web may not have heard of it. Throws while that cannot be told.
    func deletedSessions() throws -> Set<String> { try deletions.ids() }

    /// The web has heard of it.
    func forgetDeleted(_ id: String) throws { try deletions.remove(id) }

    /// Once after the update that brought `deleted.json`: what the app knew of until then.
    func rememberDeleted(_ ids: [String]) {
        guard deletions.isNew else { return }
        do { try deletions.add(Set(ids.filter { !exists($0) })) } catch { Log.fail(.data, "note what was deleted before", error) }
    }

    /// The films alone: they are nearly all of the size. Frame times stay, because the length of the session comes from them.
    func deleteVideo(_ id: String) throws {
        // First the note, so that a session cut off half-way never waits for a film that is gone.
        try updateWork(id) { $0.videoRemoved = true }
        ShortFilm(session: folder(id)).remove()
        for part in VideoParts.existing(in: folder(id)) {
            let film = VideoParts.video(part, in: folder(id))
            if FileManager.default.fileExists(atPath: film.path) { try FileManager.default.removeItem(at: film) }
        }
    }

    /// Joins a Watch-only session with a video-only one. The Watch id wins: a chunk sent again later still finds its session.
    func merge(video phoneID: String, intoWatch watchID: String) throws {
        guard phoneID != watchID, var info = try info(watchID), let phone = try self.info(phoneID) else { return }
        // The folder of the film goes at the end, and what a Watch sent into it would go too.
        guard !FileManager.default.fileExists(atPath: videoURL(watchID).path), !hasMotionFiles(phoneID) else { throw CocoaError(.fileWriteFileExists) }
        try useShortFilm(phoneID)
        // Before any file moves, so that one that cannot be read leaves both sessions whole.
        var merged = try work(phoneID)
        // Asked here, where nothing comes in between: the player may just have gone on with it, and a film being made must stay where it is.
        guard !merged.recordingOpen else { throw CocoaError(.fileWriteFileExists) }
        let watch = try work(watchID)
        info.phoneModel = phone.phoneModel
        info.drill = info.drill ?? phone.drill
        try store.write(info, SessionStore.File.session, session: watchID)
        let names = [SessionStore.File.frames, SessionStore.File.film, SessionStore.File.plays, SessionStore.File.calibration, SessionStore.File.blocks, SessionStore.File.video]
            + VideoParts.extraFiles(in: folder(phoneID))
        for name in names {
            let source = store.url(name, session: phoneID)
            guard FileManager.default.fileExists(atPath: source.path) else { continue }
            let target = store.url(name, session: watchID)
            if FileManager.default.fileExists(atPath: target.path) { try FileManager.default.removeItem(at: target) }
            try FileManager.default.moveItem(at: source, to: target)
        }
        // It has its Watch now.
        if var film = try filmRecord(watchID), film.withoutWatch != nil {
            film.withoutWatch = nil
            try store.write(film, SessionStore.File.film, session: watchID)
        }
        merged.watchSessionID = nil
        merged.namesStale = watch.namesStale
        merged.orphans = watch.orphans
        merged.manualPeaks = watch.manualPeaks
        merged.acknowledged = watch.acknowledged
        merged.owner = watch.owner ?? merged.owner
        (merged.edits, merged.clashes, merged.told) = (watch.edits, watch.clashes, watch.told)
        try saveWork(merged, watchID)
        try delete(phoneID)
    }

    // MARK: Private state

    /// Throws when the file is there but cannot be read: it holds answers that only the player can give again.
    func work(_ id: String) throws -> SessionWork {
        guard FileManager.default.fileExists(atPath: workURL(id).path) else { return SessionWork() }
        // Files written by an earlier version of the app lack the newer fields; those start at their defaults.
        guard let stored = try JSONSerialization.jsonObject(with: Data(contentsOf: workURL(id))) as? [String: Any],
              let defaults = try JSONSerialization.jsonObject(with: TennisJSON.encode(SessionWork())) as? [String: Any] else {
            throw CocoaError(.fileReadCorruptFile)
        }
        return try TennisJSON.decode(SessionWork.self, from: JSONSerialization.data(withJSONObject: defaults.merging(stored) { $1 }))
    }

    func updateWork(_ id: String, _ change: @Sendable (inout SessionWork) -> Void) throws {
        let old = try work(id)
        var new = old
        change(&new)
        if new != old { try saveWork(new, id) }
    }

    private func saveWork(_ value: SessionWork, _ id: String) throws {
        try FileManager.default.createDirectory(at: workFolder, withIntermediateDirectories: true)
        try TennisJSON.write(value, to: workURL(id))
    }

    private func workURL(_ id: String) -> URL { workFolder.appendingPathComponent(id + ".json") }

    private func read<T: Decodable>(_ type: T.Type, _ name: String, _ id: String) throws -> T? {
        try store.read(type, name, session: id)
    }
}
