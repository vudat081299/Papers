import Foundation
import TennisCore

/// What the app remembers about a session outside its folder, so the shared folder keeps to the spec.
struct SessionWork: Codable, Equatable, Sendable {
    /// The player's answer to "which one is you?" at one moment of the video.
    struct WearerAnswer: Codable, Equatable, Sendable {
        var tVideo: Double
        /// Court position of the wearer; `nil` when the wearer is not in the picture.
        var position: Point2?
        /// Out of the picture up to here: somebody else was followed until then.
        var absentUntil: Double?
    }

    /// A place where the app guessed who the wearer is. Until the player answers, `track` is not in `positions.json`.
    struct UnsurePlace: Codable, Equatable, Sendable {
        var tVideo: Double
        /// Where the guessed person went from there; the first point is the guess itself.
        var track: [PositionRecord]
    }

    var stopReason: String?
    /// Why the last clock match failed.
    var syncFailure: SyncFailure?
    var droppedFrames = 0
    /// The phone stopped before the recording was closed properly.
    var recordingOpen = false
    var wearer: [WearerAnswer] = []
    /// Video time up to which positions have been worked out.
    var locatedUntil: Double?
    /// Video time of the question "which one is you?" the analysis waits for: the first one of a session.
    var askingAt: Double?
    /// Later questions, collected while the analysis goes on and answered in one go.
    var unsure: [UnsurePlace] = []
    var positionsDone = false
    var positionsSkipped = false
    /// The phone was warm, so fewer frames around each stroke were looked at.
    var reducedDetail = false
    /// Frames looked at, and frames the phone could not decode.
    var readFrames = 0
    var unreadableFrames = 0
    /// The hands were corrected or the recording got longer, so the strokes have to be worked out again.
    var namesStale = false
    /// The player said which hand wore the Watch; files that still arrive must not undo it.
    var handsCorrected = false
    /// Strokes of an earlier analysis that the last one did not find. Those with a label are still shown.
    var orphans: Set<String> = []
    /// The phone's clock at the first Start; every later part of the film is put on the same time axis.
    var clock: ClockAnchor?
    /// The Watch was recording under its own id while this phone session ran.
    var watchSessionID: String?
    /// Swing speed of strokes added by hand, so the whole recording is not read again on every visit.
    var manualPeaks: [String: Double] = [:]
    /// CRC-32 of the manifest for which the Watch was told that everything is here.
    var acknowledged: UInt32?

    /// The strokes are at other places in the video, so other frames matter now. The player's answers stay.
    mutating func restartPositions() {
        positionsDone = false
        askingAt = nil
        unsure = []
        locatedUntil = nil
    }
}

/// Everything the review screens need from one session.
struct SessionBundle: Sendable {
    var info: SessionInfo
    var manifest: MotionManifest?
    var hasVideo = false
    var frames: [Double] = []
    var calibrations: [CalibrationRecord] = []
    var sync: SyncRecord?
    var strokes: StrokeFile?
    /// Strokes found by the app plus the ones added by hand, in time order.
    var events: [StrokeEvent] = []
    var labels: [StrokeLabel] = []
    var outcomes: [OutcomeRecord] = []
    var positions: [PositionRecord] = []
    var blocks: [BlockRecord] = []
    var work = SessionWork()

    var videoStart: Double? { frames.first }
    var hasClips: Bool { hasVideo && (sync?.status ?? .failed) != .failed }
    var videoDuration: Double { (frames.last ?? 0) - (frames.first ?? 0) }

    /// Session start on the Watch clock, the one stroke times are counted from.
    var startT: Double { manifest?.firstT ?? events.first?.tWatch ?? 0 }

    var rows: [ShotRow] {
        ShotTable.build(session: info, strokes: events, labels: labels, outcomes: outcomes, positions: positions, startT: startT)
    }

    /// The calibration that applies at one video time.
    func calibration(at tVideo: Double) -> CalibrationRecord? {
        let sorted = calibrations.sorted { $0.validFrom < $1.validFrom }
        return sorted.last { $0.validFrom <= tVideo } ?? sorted.first
    }
}

/// The only way the app touches session folders. An actor, so two edits of one file never cross.
actor SessionRepository {
    nonisolated let store: SessionStore
    private let workFolder: URL
    private var motionCache: (id: String, samples: [MotionSample])?

    init(sessions: URL, work: URL) {
        store = SessionStore(root: sessions)
        workFolder = work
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
        bundle.hasVideo = FileManager.default.fileExists(atPath: videoURL(id).path)
        bundle.frames = try frames(id)
        bundle.calibrations = try read([CalibrationRecord].self, SessionStore.File.calibration, id) ?? []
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

    func releaseMotion() { motionCache = nil }

    // MARK: Writing

    func create(_ info: SessionInfo) throws { try store.write(info, SessionStore.File.session, session: info.sessionID) }

    /// Reads, changes and writes `session.json` in one turn, because the player, the camera and the Watch all edit it.
    func updateInfo(_ id: String, _ change: @Sendable (inout SessionInfo) -> Void) throws {
        guard let old = try info(id) else { throw CocoaError(.fileNoSuchFile) }
        var new = old
        change(&new)
        if new != old { try create(new) }
    }

    /// The Watch knows which wrist it was on; the phone only knew what was once chosen. The player knows best.
    func noteWatch(_ watch: SessionInfo, session id: String) throws {
        let isCorrected = try work(id).handsCorrected
        try updateInfo(id) {
            if !isCorrected { $0.watchWrist = watch.watchWrist }
            $0.watchModel = watch.watchModel
        }
    }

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
        releaseMotion()
    }

    /// `bundle`: what the strokes were worked out from. When the recording or the hands changed meanwhile, they stay stale.
    func saveStrokes(_ file: StrokeFile, from bundle: SessionBundle) throws {
        let id = bundle.info.sessionID
        try store.write(file, SessionStore.File.strokes, session: id)
        let isCurrent = try info(id) == bundle.info && read(MotionManifest.self, SessionStore.File.manifest, id) == bundle.manifest
        let hasMoved = bundle.strokes.map { $0.strokes.map(\.tWatch) != file.strokes.map(\.tWatch) } ?? false
        let old = Set(bundle.strokes?.strokes.map(\.eventID) ?? []), new = Set(file.strokes.map(\.eventID))
        try updateWork(id) {
            $0.orphans = $0.orphans.union(old).subtracting(new)
            if isCurrent { $0.namesStale = false }
            if hasMoved { $0.restartPositions() }
        }
    }

    func appendCalibration(_ record: CalibrationRecord, session: String) throws {
        var records = try read([CalibrationRecord].self, SessionStore.File.calibration, session) ?? []
        records.append(record)
        try store.write(records, SessionStore.File.calibration, session: session)
    }

    func saveLabel(_ label: StrokeLabel, session: String) throws -> [StrokeLabel] { try saveLabels([label], session: session) }

    @discardableResult
    func saveLabels(_ new: [StrokeLabel], session: String) throws -> [StrokeLabel] {
        let ids = Set(new.map(\.eventID))
        var labels = try read([StrokeLabel].self, SessionStore.File.labels, session) ?? []
        labels.removeAll { ids.contains($0.eventID) }
        labels += new
        labels.sort { $0.tWatch < $1.tWatch }
        try store.write(labels, SessionStore.File.labels, session: session)
        return labels
    }

    func removeLabel(_ eventID: String, session: String) throws -> [StrokeLabel] {
        var labels = try read([StrokeLabel].self, SessionStore.File.labels, session) ?? []
        labels.removeAll { $0.eventID == eventID }
        try store.write(labels, SessionStore.File.labels, session: session)
        return labels
    }

    /// `nil` clears a result that was recorded by mistake.
    func saveOutcome(_ outcome: ShotOutcome?, eventID: String, tWatch: Double, session: String) throws -> [OutcomeRecord] {
        var outcomes = try read([OutcomeRecord].self, SessionStore.File.outcomes, session) ?? []
        outcomes.removeAll { $0.eventID == eventID }
        if let outcome { outcomes.append(OutcomeRecord(eventID: eventID, tWatch: tWatch, outcome: outcome)) }
        try store.write(outcomes, SessionStore.File.outcomes, session: session)
        return outcomes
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
        try updateInfo(id) {
            $0.racketHand = racket
            $0.watchWrist = watch
        }
        try updateWork(id) {
            $0.namesStale = true
            $0.handsCorrected = true
        }
    }

    /// The app was closed while it filmed. `seconds`: how long a film can be played.
    func closeInterrupted(_ id: String, seconds: @Sendable (URL) async throws -> Double) async throws {
        let films = await VideoParts.repair(in: folder(id), seconds: seconds)
        try updateWork(id) {
            $0.recordingOpen = false
            $0.stopReason = "App bị đóng đột ngột khi đang quay. Phần đã lưu vẫn dùng được." + (films > 1 ? " " + VideoParts.note(films) : "")
        }
    }

    func answerWearer(_ replies: [WearerReply], session id: String) throws {
        var positions = try read([PositionRecord].self, SessionStore.File.positions, id) ?? []
        var work = try work(id)
        WearerReply.apply(replies, to: &work, positions: &positions)
        try store.write(positions, SessionStore.File.positions, session: id)
        try saveWork(work, id)
    }

    func appendBlock(_ block: BlockRecord, session: String) throws {
        var blocks = try read([BlockRecord].self, SessionStore.File.blocks, session) ?? []
        blocks.removeAll { $0.blockID == block.blockID }
        blocks.append(block)
        try store.write(blocks, SessionStore.File.blocks, session: session)
    }

    func delete(_ id: String) throws {
        try store.delete(session: id)
        if motionCache?.id == id { motionCache = nil }
        try? FileManager.default.removeItem(at: workURL(id))
    }

    /// Joins a Watch-only session with a video-only one. The Watch id wins: a chunk sent again later still finds its session.
    func merge(video phoneID: String, intoWatch watchID: String) throws {
        guard phoneID != watchID, var info = try info(watchID), let phone = try self.info(phoneID) else { return }
        guard !FileManager.default.fileExists(atPath: videoURL(watchID).path) else { throw CocoaError(.fileWriteFileExists) }
        // Before any file moves, so that one that cannot be read leaves both sessions whole.
        var merged = try work(phoneID)
        let watch = try work(watchID)
        info.phoneModel = phone.phoneModel
        info.drill = info.drill ?? phone.drill
        try store.write(info, SessionStore.File.session, session: watchID)
        let names = [SessionStore.File.frames, SessionStore.File.calibration, SessionStore.File.blocks, SessionStore.File.video]
            + VideoParts.extraFiles(in: folder(phoneID))
        for name in names {
            let source = store.url(name, session: phoneID)
            guard FileManager.default.fileExists(atPath: source.path) else { continue }
            let target = store.url(name, session: watchID)
            if FileManager.default.fileExists(atPath: target.path) { try FileManager.default.removeItem(at: target) }
            try FileManager.default.moveItem(at: source, to: target)
        }
        merged.watchSessionID = nil
        merged.handsCorrected = watch.handsCorrected
        merged.namesStale = watch.namesStale
        merged.orphans = watch.orphans
        merged.manualPeaks = watch.manualPeaks
        merged.acknowledged = watch.acknowledged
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

extension RandomAccessCollection where Index == Int {
    /// First index for which `belongs` holds, given that it holds for every later one too.
    func partitioningIndex(where belongs: (Element) -> Bool) -> Int {
        var (low, high) = (startIndex, endIndex)
        while low < high {
            let middle = low + (high - low) / 2
            if belongs(self[middle]) { high = middle } else { low = middle + 1 }
        }
        return low
    }
}
