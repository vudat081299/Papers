import Foundation
import TennisCore

enum TransferEvent: Equatable, Sendable {
    /// `total` is `nil` until the manifest has arrived.
    case progress(sessionID: String, received: Int, total: Int?)
    /// Every sample is here, so the analysis can begin. The fast ones may still be on their way.
    case readable(sessionID: String)
    case complete(SyncAck)
    /// The player deleted this session here; the ack lets the Watch stop sending it.
    case discarded(SyncAck)
    case damaged(sessionID: String, index: Int)
    case storageFull
}

/// Keeps files from the Watch, checks them, and acknowledges a session only when every chunk is stored.
/// Files first land in an inbox folder, so nothing is lost if the app is closed between two of them.
actor TransferInbox {
    private struct Envelope: Codable {
        var kind: String
        var sessionID: String
        var index: Int
        var crc32: UInt32
        var count: Int
        var session: SessionInfo?
    }

    nonisolated let folder: URL
    private let repository: SessionRepository
    /// From the settings of now: who plays, and with which hands.
    private let settings: @Sendable (String) async -> SessionInfo
    private let onEvent: @Sendable (TransferEvent) -> Void
    private var ledgers: [String: TransferLedger] = [:]
    private let freeBytes: @Sendable () -> Int64?
    /// How often each session was asked for, so a file that is damaged on the Watch itself does not go round for ever.
    private var requests: [String: Int] = [:]
    private var draining: Task<Void, Never>?
    /// Something arrived after the running drain had listed the folder.
    private var hasMore = false
    /// What is older than this was left by an earlier run of the app.
    private let launched = Date()
    private var hasLooked = false

    /// Below this a new round of files would only fail again.
    static let minFreeBytes: Int64 = 200_000_000
    private static let maxRequests = 5

    init(folder: URL, repository: SessionRepository, freeBytes: @escaping @Sendable () -> Int64? = { Device.freeBytes }, settings: @escaping @Sendable (String) async -> SessionInfo,
         onEvent: @escaping @Sendable (TransferEvent) -> Void) {
        self.folder = folder
        self.repository = repository
        self.freeBytes = freeBytes
        self.settings = settings
        self.onEvent = onEvent
    }

    /// Must finish before the WatchConnectivity callback returns: the system deletes its file right after.
    nonisolated func accept(file: URL, metadata: TransferMetadata) throws {
        let item = folder.appendingPathComponent(UUID().uuidString, isDirectory: true)
        do {
            try FileManager.default.createDirectory(at: item, withIntermediateDirectories: true)
            let envelope = Envelope(kind: metadata.kind.rawValue, sessionID: metadata.sessionID, index: metadata.index,
                                    crc32: metadata.crc32, count: metadata.count, session: metadata.session)
            // First, so that an app closed between the two knows afterwards whose file it lost.
            try TennisJSON.write(envelope, to: item.appendingPathComponent("envelope.json"))
            try FileManager.default.moveItem(at: file, to: item.appendingPathComponent("payload"))
        } catch {
            try? FileManager.default.removeItem(at: item)
            Log.fail(.transfer, "keep a file from the Watch", error)
            want(metadata.sessionID)
            onEvent(isDiskFull(error) ? .storageFull : .damaged(sessionID: metadata.sessionID, index: metadata.index))
            throw error
        }
    }

    /// Stores everything that is waiting. Safe to call at any time, any number of times: only one round runs at once,
    /// because two would each write back a ledger that lacks the other's files.
    func drain() async {
        hasMore = true
        if draining == nil {
            draining = Task {
                while hasMore {
                    hasMore = false
                    await storeWaiting()
                }
                draining = nil
            }
        }
        await draining?.value
    }

    private func storeWaiting() async {
        let items = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)) ?? []
        for item in items {
            let envelope = try? TennisJSON.read(Envelope.self, from: item.appendingPathComponent("envelope.json"))
            guard let envelope, let data = try? Data(contentsOf: item.appendingPathComponent("payload")) else {
                giveUp(item, envelope)
                continue
            }
            do {
                try await store(envelope, data)
            } catch where isDiskFull(error) {
                // Stays in the inbox for the next round.
                Log.fail(.transfer, "store a file from the Watch", error)
                onEvent(.storageFull)
                return
            } catch {
                Log.fail(.transfer, "\(envelope.kind) \(envelope.index) from the Watch", error)
                want(envelope.sessionID)
                onEvent(.damaged(sessionID: envelope.sessionID, index: envelope.index))
            }
            try? FileManager.default.removeItem(at: item)
        }
    }

    /// A file of which only one half is here: still arriving, or cut off when the app was closed.
    private func giveUp(_ item: URL, _ envelope: Envelope?) {
        guard let changed = Self.changed(item), changed < launched else { return }
        Log.note(.transfer, "a file from the Watch was cut off")
        // Without its envelope nobody knows whose it was; `askForMissing` finds out from what the session lacks.
        if let envelope { want(envelope.sessionID) }
        try? FileManager.default.removeItem(at: item)
    }

    private static func changed(_ url: URL) -> Date? { try? url.resourceValues(forKeys: [.contentModificationDateKey]).contentModificationDate }

    // MARK: Asking again

    /// A session that got nothing for so long, in seconds, is not in the middle of arriving.
    private static let quiet = 600.0

    /// Once after a launch: whatever was lost while the app was closed, or in a way it never noticed.
    private func askForMissing() async {
        guard !hasLooked else { return }
        hasLooked = true
        for info in (try? await repository.sessions()) ?? [] {
            let id = info.sessionID, motion = repository.folder(id).appendingPathComponent("motion", isDirectory: true)
            guard let changed = Self.changed(motion), changed < launched.addingTimeInterval(-Self.quiet), await lacksParts(id) else { continue }
            Log.note(.transfer, "\(id) lacks parts")
            want(id)
        }
    }

    /// Told from the names of the files: reading hours of samples would hold up the launch.
    private func lacksParts(_ id: String) async -> Bool {
        guard let ack = ack(id) else { return await repository.motionProgress(id).received > 0 }
        guard await (try? repository.work(id))?.acknowledged != ack.manifestCRC32 else { return false }
        let folder = repository.folder(id)
        let manifest = try? TennisJSON.read(MotionManifest.self, from: folder.appendingPathComponent(SessionStore.File.manifest))
        let lacksJolts = manifest?.jolts != nil && !FileManager.default.fileExists(atPath: folder.appendingPathComponent(SessionStore.File.jolts).path)
        return await !repository.hasAllMotion(id) || lacksJolts
    }

    private static let wantedKey = "wantedSessions"
    private static let deletedKey = "deletedSessions"
    private static let wantedLock = NSLock()

    /// The Watch counts a delivered file as done, so a session that lost one has to be asked for. Survives a restart.
    private nonisolated func want(_ id: String) {
        Self.wantedLock.withLock {
            let known = UserDefaults.standard.stringArray(forKey: Self.wantedKey) ?? []
            if !known.contains(id) { UserDefaults.standard.set(known + [id], forKey: Self.wantedKey) }
        }
    }

    /// Sessions to ask the Watch for now. Each is handed out once; it comes back only if a file fails again.
    func takeRequests() async -> [String] {
        guard freeBytes() ?? .max >= Self.minFreeBytes else { return [] }
        await drain()
        await askForMissing()
        let wanted = Self.wantedLock.withLock { () -> [String] in
            defer { UserDefaults.standard.removeObject(forKey: Self.wantedKey) }
            return UserDefaults.standard.stringArray(forKey: Self.wantedKey) ?? []
        }
        return wanted.filter { id in
            guard !isDeleted(id) else { return false }
            requests[id, default: 0] += 1
            return requests[id]! <= Self.maxRequests
        }
    }

    /// What the Watch asks for, read from the disk as it is now: a remembered ledger would not know of files that got lost since.
    func answer(_ question: HoldingQuestion) async -> HoldingAnswer {
        await drain()
        var answer = HoldingAnswer(isFull: freeBytes() ?? .max < Self.minFreeBytes)
        for claim in question.sessions {
            guard answer.add(holding(claim)) else { break }
        }
        return answer
    }

    private func holding(_ claim: SyncAck) -> SessionHolding {
        if isDeleted(claim.sessionID, at: claim.sampleCount) { return SessionHolding(sessionID: claim.sessionID, state: .deleted(claim)) }
        let ledger = ledgerOnDisk(claim.sessionID)
        // Or a lost file would be taken for a repeated one when it comes again.
        if ledgers[claim.sessionID] != nil { ledgers[claim.sessionID] = ledger }
        return ledger.holding(for: claim, manifestCRC32: ack(claim.sessionID)?.manifestCRC32)
    }

    // MARK: Deleting

    /// Files still on their way must not bring the session back, and the Watch must not send them for ever.
    func delete(_ id: String) async throws {
        let known = Self.deletedSessions
        UserDefaults.standard.set(Array(known.suffix(Self.maxDeleted)) + [id], forKey: Self.deletedKey)
        Self.note(sampleCount: ack(id)?.sampleCount, ofDeleted: id)
        // What is being stored now does not know yet that the session goes.
        await draining?.value
        let ack = ack(id)
        do {
            try await repository.delete(id)
        } catch {
            UserDefaults.standard.set(known, forKey: Self.deletedKey)
            throw error
        }
        ledgers[id] = nil
        // A longer recording that came just now has ended the deletion.
        if let ack, isDeleted(id) { onEvent(.discarded(ack)) }
    }

    private static let maxDeleted = 500
    private static var deletedSessions: [String] { UserDefaults.standard.stringArray(forKey: deletedKey) ?? [] }
    private func isDeleted(_ id: String) -> Bool { Self.deletedSessions.contains(id) }

    /// How long each deleted session was, beside the older list that knows only their ids.
    private static let deletedCountsKey = "deletedSampleCounts"
    private static var deletedCounts: [String: Int] { UserDefaults.standard.dictionary(forKey: deletedCountsKey) as? [String: Int] ?? [:] }

    private static func note(sampleCount: Int?, ofDeleted id: String) {
        let deleted = Set(deletedSessions)
        var counts = deletedCounts.filter { deleted.contains($0.key) }
        counts[id] = sampleCount
        UserDefaults.standard.set(counts, forKey: deletedCountsKey)
    }

    /// `sampleCount`: of the closed recording on the Watch. Longer than what was deleted: the Watch went on with it since, and nobody has deleted that.
    private func isDeleted(_ id: String, at sampleCount: Int) -> Bool {
        guard isDeleted(id) else { return false }
        guard let deleted = Self.deletedCounts[id] else {
            // Its manifest was not here when it was deleted.
            Self.note(sampleCount: sampleCount, ofDeleted: id)
            return true
        }
        if sampleCount <= deleted { return true }
        Log.note(.transfer, "\(id) went on after it was deleted")
        UserDefaults.standard.set(Self.deletedSessions.filter { $0 != id }, forKey: Self.deletedKey)
        return false
    }

    // MARK: Storing

    private func store(_ envelope: Envelope, _ data: Data) async throws {
        // The id becomes a folder name.
        guard UUID(uuidString: envelope.sessionID) != nil else { throw CocoaError(.fileReadCorruptFile) }
        let id = envelope.sessionID.lowercased()
        if isDeleted(id) {
            guard envelope.kind == TransferMetadata.Kind.manifest.rawValue else { return }
            if isDeleted(id, at: envelope.count) {
                return onEvent(.discarded(SyncAck(sessionID: id, sampleCount: envelope.count, manifestCRC32: envelope.crc32)))
            }
            // Its chunks came first and were dropped.
            want(id)
        }
        if envelope.kind == TransferMetadata.Kind.log.rawValue {
            if try await repository.info(id) != nil { try write(data, to: repository.folder(id).appendingPathComponent(SessionLog.watchFileName)) }
            return
        }
        if try await repository.info(id) == nil {
            let settings = await settings(id)
            // Without details from the Watch the date is the day the file arrived.
            var info = envelope.session?.completed(from: settings) ?? settings
            info.sessionID = id
            try await repository.create(info)
        } else if let watch = envelope.session {
            try await repository.noteWatch(watch, session: id)
        }
        var ledger = ledger(id)
        let folder = repository.folder(id)
        if envelope.kind == TransferMetadata.Kind.manifest.rawValue {
            guard CRC32.checksum(data) == envelope.crc32 else { throw CocoaError(.fileReadCorruptFile) }
            let manifest = try TennisJSON.decode(MotionManifest.self, from: data)
            guard manifest.sessionID == id else { throw CocoaError(.fileReadCorruptFile) }
            ledger.receiveManifest(manifest)
            try await repository.saveManifest(data, session: id)
        } else if envelope.kind == TransferMetadata.Kind.jolts.rawValue {
            guard CRC32.checksum(data) == envelope.crc32 else { throw CocoaError(.fileReadCorruptFile) }
            if try ledger.receiveJolts(data) { try write(data, to: folder.appendingPathComponent(SessionStore.File.jolts)) }
        } else if try ledger.receiveChunk(index: envelope.index, data: data) {
            try write(data, to: folder.appendingPathComponent(SessionStore.File.chunk(envelope.index)))
        }
        ledgers[id] = ledger
        await repository.releaseMotion()
        onEvent(.progress(sessionID: id, received: ledger.received.count, total: ledger.manifest?.chunks.count))
        // While the Watch goes on with a finished session, its new chunks say nothing about the manifest that is here.
        let isAwaited = envelope.kind == TransferMetadata.Kind.chunk.rawValue ? ledger.promises(envelope.index) : ledger.hasPromisedJolts
        guard envelope.kind == TransferMetadata.Kind.manifest.rawValue || isAwaited else { return }
        if ledger.isComplete, let ack = ack(id) { await give(ack) } else if ledger.hasMotion { onEvent(.readable(sessionID: id)) }
    }

    // MARK: Acknowledging

    /// At launch: a session can be whole although its ack was never sent, when the app was closed between the two.
    func acknowledgeWholeSessions() async {
        for info in (try? await repository.sessions()) ?? [] {
            let id = info.sessionID
            guard await repository.hasAllMotion(id), let ack = ack(id),
                  await (try? repository.work(id))?.acknowledged != ack.manifestCRC32, ledger(id).isComplete else { continue }
            await give(ack)
        }
    }

    private func give(_ ack: SyncAck) async {
        onEvent(.complete(ack))
        do {
            try await repository.updateWork(ack.sessionID) { $0.acknowledged = ack.manifestCRC32 }
        } catch {
            Log.fail(.transfer, "note the ack", error)
        }
    }

    /// `nil` while the manifest is not here.
    private func ack(_ id: String) -> SyncAck? {
        guard let data = try? Data(contentsOf: repository.folder(id).appendingPathComponent(SessionStore.File.manifest)),
              let manifest = try? TennisJSON.decode(MotionManifest.self, from: data) else { return nil }
        return SyncAck(sessionID: id, sampleCount: manifest.sampleCount, manifestCRC32: CRC32.checksum(data))
    }

    /// After a restart the ledger is rebuilt from the files that are really on disk.
    private func ledger(_ id: String) -> TransferLedger {
        if let known = ledgers[id] { return known }
        let ledger = ledgerOnDisk(id)
        ledgers[id] = ledger
        return ledger
    }

    private func ledgerOnDisk(_ id: String) -> TransferLedger {
        var ledger = TransferLedger()
        let motion = repository.folder(id).appendingPathComponent("motion", isDirectory: true)
        let files = (try? FileManager.default.contentsOfDirectory(at: motion, includingPropertiesForKeys: nil)) ?? []
        for file in files where file.pathExtension == "tmot" {
            guard let index = Int(file.deletingPathExtension().lastPathComponent.split(separator: "-").last ?? ""),
                  let data = try? Data(contentsOf: file) else { continue }
            _ = try? ledger.receiveChunk(index: index, data: data)
        }
        if let data = try? Data(contentsOf: repository.folder(id).appendingPathComponent(SessionStore.File.jolts)) { _ = try? ledger.receiveJolts(data) }
        if let data = try? Data(contentsOf: repository.folder(id).appendingPathComponent(SessionStore.File.manifest)),
           let manifest = try? TennisJSON.decode(MotionManifest.self, from: data) {
            ledger.receiveManifest(manifest)
        }
        return ledger
    }

    private func write(_ data: Data, to url: URL) throws {
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: url, options: .atomic)
    }
}
