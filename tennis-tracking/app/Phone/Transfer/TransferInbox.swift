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

    init(folder: URL, repository: SessionRepository, fallback: @escaping @Sendable (String) -> SessionInfo,
         onEvent: @escaping @Sendable (TransferEvent) -> Void) {
        self.folder = folder
        self.repository = repository
        self.fallback = fallback
        self.onEvent = onEvent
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
            let isFull = (error as? CocoaError)?.code == .fileWriteOutOfSpace
            onEvent(isFull ? .storageFull : .damaged(sessionID: metadata.sessionID, index: metadata.index))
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
            } catch let error as CocoaError where error.code == .fileWriteOutOfSpace {
                onEvent(.storageFull)
                return
            } catch {
                // The Watch still holds the original and sends it again until it sees an ack.
                onEvent(.damaged(sessionID: envelope.sessionID, index: envelope.index))
            }
            try? FileManager.default.removeItem(at: item)
        }
    }

    func forget(_ sessionID: String) { ledgers[sessionID] = nil }

    func missing(_ sessionID: String) async -> [Int] { await ledger(sessionID).missing }

    private func store(_ envelope: Envelope, _ data: Data) async throws {
        // The id becomes a folder name.
        guard UUID(uuidString: envelope.sessionID) != nil else { throw CocoaError(.fileReadCorruptFile) }
        let id = envelope.sessionID.lowercased()
        if try await repository.info(id) == nil {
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
