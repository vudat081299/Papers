import Foundation

/// The part of WatchConnectivity that `TransferQueue` needs.
public protocol FileSender: Sendable {
    var canSend: Bool { get }
    /// Files handed to the system and not finished yet, also those from before a restart of the app.
    func queued() -> [TransferMetadata]
    func send(_ file: URL, metadata: TransferMetadata)
    func cancel(sessionID: String)
}

/// Watch side: gets every session to the iPhone, its closed chunks already while it is recorded, and allows deleting it only after a matching ack.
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
        /// `nil` while the session is recorded, and when it cannot be read.
        var manifest: MotionManifest?
        /// `nil` when the session cannot be read.
        var outbox: TransferOutbox?
    }

    private let store: SessionStore
    private let sender: FileSender
    private var entries: [String: Entry] = [:]
    private var recording: String?
    private var live: String?

    public init(store: SessionStore, sender: FileSender) {
        self.store = store
        self.sender = sender
    }

    /// The session being recorded now. `refresh` leaves it alone, however late a queued call runs. A finished session that is being
    /// recorded again loses its manifest until it is closed a second time; the chunks the iPhone has stay delivered.
    public func setRecording(_ id: String?) {
        recording = id
        guard let id, let entry = entries[id], entry.outbox?.isWhole != false else { return }
        entries[id] = entry.outbox.map { Entry(session: entry.session, manifest: nil, outbox: $0.reopened()) }
        sender.cancel(sessionID: id)
    }

    /// The session somebody watches live now. While it is recorded no more files are handed over: they would slow down what is shown.
    /// Counts for that recording only and is kept nowhere, so neither a Stop nor a restart of the app leaves files behind.
    public func setLive(_ id: String?) {
        guard id != live else { return }
        live = id
        pump()
    }

    private var isHeld: Bool { live != nil && live == recording }

    /// A chunk of the session being recorded is closed and can travel. Call `pump()` afterwards. Anything about another session
    /// comes too late: `refresh` finds its chunks in the manifest.
    public func add(_ chunk: MotionChunkInfo, of session: SessionInfo) {
        let id = session.sessionID
        guard id == recording else { return }
        // After a restart of the app the file knows what was delivered before.
        var outbox = entries[id]?.outbox ?? saved(id)?.reopened() ?? TransferOutbox(recording: id)
        outbox.add(chunk)
        entries[id] = Entry(session: session, manifest: nil, outbox: outbox)
        save(outbox)
    }

    /// Reads the sessions on disk and closes those a crash left open. Returns the ids that had to be rescued.
    @discardableResult
    public func refresh() throws -> [String] {
        var rescued: [String] = []
        let sessions = try store.list()
        let onDisk = Set(sessions.map(\.sessionID))
        entries = entries.filter { onDisk.contains($0.key) || $0.key == recording }
        for session in sessions where session.sessionID != recording {
            let id = session.sessionID
            if entries[id]?.outbox?.isWhole == true { continue }
            if let known = acknowledged(session) {
                entries[id] = known
                continue
            }
            let wasClosed = FileManager.default.fileExists(atPath: store.url(SessionStore.File.manifest, session: id).path)
            do {
                let manifest = try MotionChunkWriter.recover(directory: store.directory(id), sessionID: id,
                                                             sampleRate: TennisConfig.sampleRate)
                guard manifest.sampleCount > 0 else {
                    try store.delete(session: id)
                    continue
                }
                let data = try Data(contentsOf: store.url(SessionStore.File.manifest, session: id))
                var outbox = TransferOutbox(manifest: manifest, manifestData: data)
                for earlier in [saved(id), entries[id]?.outbox] { earlier.map { outbox.adopt($0) } }
                save(outbox)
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
        guard sender.canSend, !isHeld else { return }
        let queued = Dictionary(grouping: sender.queued(), by: \.sessionID)
        for (id, entry) in entries.sorted(by: { $0.value.session.startedAt < $1.value.session.startedAt }) {
            guard let outbox = entry.outbox else { continue }
            // A file on its way from before the recording went on is not the one that is wanted now.
            let holds = (queued[id] ?? []).filter { outbox.crc32(of: $0.item) == $0.crc32 }.map(\.item)
            for item in outbox.pending(queued: Set(holds)) {
                switch item {
                case .manifest:
                    guard let manifest = entry.manifest, let crc32 = outbox.manifestCRC32 else { continue }
                    sender.send(store.url(SessionStore.File.manifest, session: id), metadata: TransferMetadata(
                        kind: .manifest, sessionID: id, index: manifest.chunks.count, crc32: crc32,
                        count: manifest.sampleCount, session: entry.session))
                    // A log that gets lost is not worth a second try, so it is not part of the outbox.
                    let log = store.url(SessionLog.fileName, session: id)
                    if FileManager.default.fileExists(atPath: log.path) {
                        sender.send(log, metadata: TransferMetadata(kind: .log, sessionID: id, index: 0, crc32: 0, count: 0,
                                                                    session: entry.session))
                    }
                case .jolts:
                    guard let jolts = entry.manifest?.jolts else { continue }
                    sender.send(store.url(SessionStore.File.jolts, session: id), metadata: TransferMetadata(
                        kind: .jolts, sessionID: id, index: 0, crc32: jolts.crc32, count: jolts.count, session: entry.session))
                case .chunk(let index):
                    let file = store.url(SessionStore.File.chunk(index), session: id)
                    // Not the same file any more, or closed anew: `refresh` or the recording will say so.
                    guard let crc32 = outbox.crc32(of: item), let header = Self.header(of: file), header.crc32 == crc32 else { continue }
                    sender.send(file, metadata: TransferMetadata(
                        kind: .chunk, sessionID: id, index: index, crc32: crc32, count: header.count,
                        session: entry.session))
                case .log: break
                }
            }
        }
    }

    /// Call when the system finished a file. A failed one is offered again by the next `pump()`.
    public func finished(_ metadata: TransferMetadata, delivered: Bool) {
        guard delivered else { return }
        change(metadata.sessionID) {
            // An older version of the file does not stand for the one that is wanted now.
            if $0.crc32(of: metadata.item) == metadata.crc32 { $0.markDelivered(metadata.item) }
        }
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

    /// The finished sessions, newest first.
    public func items() -> [Item] {
        entries.values.filter { $0.outbox?.isWhole != false }.map { entry in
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

    /// What arrives before `refresh` or the first chunk after a restart changes the file alone.
    private func change(_ id: String, _ body: (inout TransferOutbox) -> Void) {
        guard let old = entries[id]?.outbox ?? saved(id) else { return }
        var outbox = old
        body(&outbox)
        guard outbox != old else { return }
        if entries[id]?.outbox != nil { entries[id]?.outbox = outbox }
        save(outbox)
    }

    /// Nothing of it will be sent, so its chunks need no check. Reading hours of them holds up a Start on a Watch that has just opened the app.
    private func acknowledged(_ session: SessionInfo) -> Entry? {
        guard let outbox = saved(session.sessionID), outbox.isAcknowledged,
              let data = try? Data(contentsOf: store.url(SessionStore.File.manifest, session: session.sessionID)),
              CRC32.checksum(data) == outbox.manifestCRC32, let manifest = try? TennisJSON.decode(MotionManifest.self, from: data) else { return nil }
        return Entry(session: session, manifest: manifest, outbox: outbox)
    }

    private func saved(_ id: String) -> TransferOutbox? { (try? store.read(TransferOutbox.self, Self.outboxFile, session: id)) ?? nil }

    /// Losing this file only means sending again, which the iPhone ignores as a duplicate, so a full disk must not stop the transfer.
    private func save(_ outbox: TransferOutbox) { try? store.write(outbox, Self.outboxFile, session: outbox.sessionID) }

    private static func header(of chunk: URL) -> MotionFile.Header? {
        guard let handle = try? FileHandle(forReadingFrom: chunk) else { return nil }
        defer { try? handle.close() }
        guard let data = try? handle.read(upToCount: MotionFile.headerSize) else { return nil }
        return try? MotionFile.header(of: data)
    }
}
