import Foundation

/// The part of WatchConnectivity that `TransferQueue` needs.
public protocol FileSender: Sendable {
    var canSend: Bool { get }
    /// Files handed to the system and not finished yet, also those from before a restart of the app.
    func queued() -> [TransferMetadata]
    func send(_ file: URL, metadata: TransferMetadata)
    func cancel(sessionID: String)
}

/// Watch side: gets every finished session to the iPhone and allows deleting it only after a matching ack.
public actor TransferQueue {
    public enum State: Equatable, Sendable {
        case sending
        /// Everything was delivered; the iPhone has not confirmed it yet.
        case waitingForAck
        case acknowledged
        /// The recording cannot be read; its files are left alone.
        case damaged
    }

    public struct Item: Equatable, Sendable, Identifiable {
        public var session: SessionInfo
        public var state: State
        public var sentFiles: Int
        public var totalFiles: Int
        public var sampleCount: Int
        /// Seconds from the first to the last sample.
        public var duration: Double
        public var gapCount: Int
        public var id: String { session.sessionID }
        /// The iPhone does not have all of it yet.
        public var isOnItsWay: Bool { state == .sending || state == .waitingForAck }

        public init(session: SessionInfo, state: State, sentFiles: Int, totalFiles: Int, sampleCount: Int, duration: Double, gapCount: Int) {
            self.session = session; self.state = state
            self.sentFiles = sentFiles; self.totalFiles = totalFiles
            self.sampleCount = sampleCount; self.duration = duration; self.gapCount = gapCount
        }
    }

    public enum QueueError: Error, Equatable, Sendable { case notAcknowledged }

    static let outboxFile = "outbox.json"

    private struct Entry {
        var session: SessionInfo
        var manifest: MotionManifest?
        var outbox: TransferOutbox?
    }

    private let store: SessionStore
    private let sender: FileSender
    private var entries: [String: Entry] = [:]
    private var recording: String?

    public init(store: SessionStore, sender: FileSender) {
        self.store = store
        self.sender = sender
    }

    /// The session being recorded now. `refresh` leaves it alone, however late a queued call runs.
    /// A finished session that is being recorded again leaves the queue until it is closed a second time.
    public func setRecording(_ id: String?) {
        recording = id
        if let id, entries.removeValue(forKey: id) != nil { sender.cancel(sessionID: id) }
    }

    /// Reads the sessions on disk and closes those a crash left open. Returns the ids that had to be rescued.
    /// `active` is the session being recorded now, which must not be touched.
    @discardableResult
    public func refresh(active: String? = nil) throws -> [String] {
        var rescued: [String] = []
        for session in try store.list() where session.sessionID != active && session.sessionID != recording {
            let id = session.sessionID
            if entries[id]?.outbox != nil { continue }
            let wasClosed = FileManager.default.fileExists(atPath: store.url(SessionStore.File.manifest, session: id).path)
            do {
                let manifest = try MotionChunkWriter.recover(directory: store.directory(id), sessionID: id,
                                                             sampleRate: TennisConfig.sampleRate)
                guard manifest.sampleCount > 0 else {
                    try store.delete(session: id)
                    continue
                }
                let data = try Data(contentsOf: store.url(SessionStore.File.manifest, session: id))
                let fresh = TransferOutbox(manifest: manifest, manifestData: data)
                let saved = (try? store.read(TransferOutbox.self, Self.outboxFile, session: id)) ?? nil
                // A saved outbox belongs to this recording only while the manifest is still the same file.
                let outbox = saved.flatMap { $0.manifestCRC32 == fresh.manifestCRC32 ? $0 : nil } ?? fresh
                // Without it the files are only sent again, so a full disk must not stop the transfer.
                try? store.write(outbox, Self.outboxFile, session: id)
                entries[id] = Entry(session: session, manifest: manifest, outbox: outbox)
                if !wasClosed { rescued.append(id) }
            } catch {
                entries[id] = Entry(session: session, manifest: nil, outbox: nil)
            }
        }
        return rescued
    }

    /// Hands to the system every file it does not hold yet. Safe to call at any time.
    public func pump() {
        guard sender.canSend else { return }
        let queued = Dictionary(grouping: sender.queued(), by: \.sessionID)
        for (id, entry) in entries.sorted(by: { $0.value.session.startedAt < $1.value.session.startedAt }) {
            guard let outbox = entry.outbox, let manifest = entry.manifest else { continue }
            for item in outbox.pending(queued: Set((queued[id] ?? []).map(\.item))) {
                switch item {
                case .manifest:
                    sender.send(store.url(SessionStore.File.manifest, session: id), metadata: TransferMetadata(
                        kind: .manifest, sessionID: id, index: manifest.chunks.count, crc32: outbox.manifestCRC32,
                        count: manifest.sampleCount, session: entry.session))
                    // A log that gets lost is not worth a second try, so it is not part of the outbox.
                    let log = store.url(SessionLog.fileName, session: id)
                    if FileManager.default.fileExists(atPath: log.path) {
                        sender.send(log, metadata: TransferMetadata(kind: .log, sessionID: id, index: 0, crc32: 0, count: 0,
                                                                    session: entry.session))
                    }
                case .chunk(let index):
                    guard let info = manifest.chunks.first(where: { $0.index == index }) else { continue }
                    sender.send(store.url(SessionStore.File.chunk(index), session: id), metadata: TransferMetadata(
                        kind: .chunk, sessionID: id, index: index, crc32: info.crc32, count: info.count,
                        session: entry.session))
                case .log: break
                }
            }
        }
    }

    /// Call when the system finished a file. A failed one is offered again by the next `pump()`.
    public func finished(_ metadata: TransferMetadata, delivered: Bool) {
        guard delivered else { return }
        change(metadata.sessionID) { $0.markDelivered(metadata.item) }
    }

    @discardableResult
    public func acknowledge(_ ack: SyncAck) -> Bool {
        var matched = false
        change(ack.sessionID) { matched = $0.acknowledge(ack) }
        if matched { sender.cancel(sessionID: ack.sessionID) }
        return matched
    }

    public func sendAgain(_ id: String) {
        change(id) { $0.sendAgain() }
        pump()
    }

    public func delete(_ id: String) throws {
        guard entries[id]?.outbox?.isAcknowledged == true else { throw QueueError.notAcknowledged }
        sender.cancel(sessionID: id)
        try store.delete(session: id)
        entries[id] = nil
    }

    /// Newest first.
    public func items() -> [Item] {
        entries.values.map { entry in
            let files = entry.outbox?.items.count ?? 0
            let sent = entry.outbox?.delivered.count ?? 0
            let state: State
            if let outbox = entry.outbox {
                state = outbox.isAcknowledged ? .acknowledged : sent == files ? .waitingForAck : .sending
            } else {
                state = .damaged
            }
            return Item(session: entry.session, state: state, sentFiles: sent, totalFiles: files,
                        sampleCount: entry.manifest?.sampleCount ?? 0,
                        duration: entry.manifest.map { $0.lastT - $0.firstT } ?? 0, gapCount: entry.manifest?.gaps.count ?? 0)
        }.sorted { ($0.session.startedAt, $0.id) > ($1.session.startedAt, $1.id) }
    }

    private func change(_ id: String, _ body: (inout TransferOutbox) -> Void) {
        guard var outbox = entries[id]?.outbox else { return }
        body(&outbox)
        guard outbox != entries[id]?.outbox else { return }
        entries[id]?.outbox = outbox
        // Losing this file only means sending again, which the iPhone ignores as a duplicate.
        try? store.write(outbox, Self.outboxFile, session: id)
    }
}
