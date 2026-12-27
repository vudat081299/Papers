import Foundation
import TennisCore

enum TransferEvent: Equatable, Sendable {
    /// `total` is `nil` until the manifest has arrived.
    case progress(sessionID: String, received: Int, total: Int?)
    case complete(SyncAck)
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
    private let fallback: @Sendable (String) -> SessionInfo
    private let onEvent: @Sendable (TransferEvent) -> Void
    private var ledgers: [String: TransferLedger] = [:]
    private let freeBytes: @Sendable () -> Int64?
    /// How often each session was asked for, so a file that is damaged on the Watch itself does not go round for ever.
    private var requests: [String: Int] = [:]

    /// Below this a new round of files would only fail again.
    static let minFreeBytes: Int64 = 200_000_000
    private static let maxRequests = 5

    init(folder: URL, repository: SessionRepository, freeBytes: @escaping @Sendable () -> Int64? = TransferInbox.freeBytesOnDevice, fallback: @escaping @Sendable (String) -> SessionInfo,
         onEvent: @escaping @Sendable (TransferEvent) -> Void) {
        self.folder = folder
        self.repository = repository
        self.freeBytes = freeBytes
        self.fallback = fallback
        self.onEvent = onEvent
    }

    static let freeBytesOnDevice: @Sendable () -> Int64? = {
        ((try? FileManager.default.attributesOfFileSystem(forPath: NSHomeDirectory()))?[.systemFreeSize] as? NSNumber)?.int64Value
    }

    /// Must finish before the WatchConnectivity callback returns: the system deletes its file right after.
    nonisolated func accept(file: URL, metadata: TransferMetadata) throws {
        let item = folder.appendingPathComponent(UUID().uuidString, isDirectory: true)
        do {
            try FileManager.default.createDirectory(at: item, withIntermediateDirectories: true)
            try FileManager.default.moveItem(at: file, to: item.appendingPathComponent("payload"))
            let envelope = Envelope(kind: metadata.kind.rawValue, sessionID: metadata.sessionID, index: metadata.index,
                                    crc32: metadata.crc32, count: metadata.count, session: metadata.session)
            try TennisJSON.write(envelope, to: item.appendingPathComponent("envelope.json"))
        } catch {
            try? FileManager.default.removeItem(at: item)
            Log.fail(.transfer, "keep a file from the Watch", error)
            want(metadata.sessionID)
            onEvent(isDiskFull(error) ? .storageFull : .damaged(sessionID: metadata.sessionID, index: metadata.index))
            throw error
        }
    }

    /// Stores everything that is waiting. Safe to call at any time, any number of times.
    func drain() async {
        let items = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)) ?? []
        for item in items {
            guard let envelope = try? TennisJSON.read(Envelope.self, from: item.appendingPathComponent("envelope.json")),
                  let data = try? Data(contentsOf: item.appendingPathComponent("payload")) else { continue }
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

    // MARK: Asking again

    private static let wantedKey = "wantedSessions"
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
        let wanted = Self.wantedLock.withLock { () -> [String] in
            defer { UserDefaults.standard.removeObject(forKey: Self.wantedKey) }
            return UserDefaults.standard.stringArray(forKey: Self.wantedKey) ?? []
        }
        return wanted.filter { id in
            requests[id, default: 0] += 1
            return requests[id]! <= Self.maxRequests
        }
    }

    func forget(_ sessionID: String) { ledgers[sessionID] = nil }

    func missing(_ sessionID: String) async -> [Int] { await ledger(sessionID).missing }

    private func store(_ envelope: Envelope, _ data: Data) async throws {
        // The id becomes a folder name.
        guard UUID(uuidString: envelope.sessionID) != nil else { throw CocoaError(.fileReadCorruptFile) }
        let id = envelope.sessionID.lowercased()
        if envelope.kind == TransferMetadata.Kind.log.rawValue {
            if try await repository.info(id) != nil { try write(data, to: repository.folder(id).appendingPathComponent(SessionLog.watchFileName)) }
            return
        }
        if var info = try await repository.info(id) {
            // The Watch knows which wrist it was on; the phone only knew what was once chosen.
            if let watch = envelope.session, info.watchWrist != watch.watchWrist || info.watchModel != watch.watchModel {
                info.watchWrist = watch.watchWrist
                info.watchModel = watch.watchModel
                try await repository.create(info)
            }
        } else {
            var info = envelope.session ?? fallback(id)
            info.sessionID = id
            try await repository.create(info)
        }
        var ledger = await ledger(id)
        let folder = repository.folder(id)
        if envelope.kind == TransferMetadata.Kind.manifest.rawValue {
            guard CRC32.checksum(data) == envelope.crc32 else { throw CocoaError(.fileReadCorruptFile) }
            let manifest = try TennisJSON.decode(MotionManifest.self, from: data)
            guard manifest.sessionID == id else { throw CocoaError(.fileReadCorruptFile) }
            ledger.receiveManifest(manifest)
            // Raw bytes, not re-encoded: the ack carries their checksum.
            try write(data, to: folder.appendingPathComponent(SessionStore.File.manifest))
        } else if try ledger.receiveChunk(index: envelope.index, data: data) {
            try write(data, to: folder.appendingPathComponent(SessionStore.File.chunk(envelope.index)))
        }
        ledgers[id] = ledger
        await repository.releaseMotion()
        report(id, ledger)
    }

    private func report(_ id: String, _ ledger: TransferLedger) {
        onEvent(.progress(sessionID: id, received: ledger.received.count, total: ledger.manifest?.chunks.count))
        guard ledger.isComplete, let manifest = ledger.manifest,
              let data = try? Data(contentsOf: repository.folder(id).appendingPathComponent(SessionStore.File.manifest)) else { return }
        onEvent(.complete(SyncAck(sessionID: id, sampleCount: manifest.sampleCount, manifestCRC32: CRC32.checksum(data))))
    }

    /// After a restart the ledger is rebuilt from the files that are really on disk.
    private func ledger(_ id: String) async -> TransferLedger {
        if let known = ledgers[id] { return known }
        var ledger = TransferLedger()
        let motion = repository.folder(id).appendingPathComponent("motion", isDirectory: true)
        let files = (try? FileManager.default.contentsOfDirectory(at: motion, includingPropertiesForKeys: nil)) ?? []
        for file in files where file.pathExtension == "tmot" {
            guard let index = Int(file.deletingPathExtension().lastPathComponent.split(separator: "-").last ?? ""),
                  let data = try? Data(contentsOf: file) else { continue }
            _ = try? ledger.receiveChunk(index: index, data: data)
        }
        if let data = try? Data(contentsOf: repository.folder(id).appendingPathComponent(SessionStore.File.manifest)),
           let manifest = try? TennisJSON.decode(MotionManifest.self, from: data) {
            ledger.receiveManifest(manifest)
        }
        ledgers[id] = ledger
        return ledger
    }

    private func write(_ data: Data, to url: URL) throws {
        try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
        try data.write(to: url, options: .atomic)
    }
}
