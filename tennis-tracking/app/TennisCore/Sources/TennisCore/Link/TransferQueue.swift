import Foundation

/// A file handed to the system and not finished yet.
public struct OutgoingFile: Equatable, Sendable {
    public var metadata: TransferMetadata
    /// 0–1. Stays 0 when the system does not tell.
    public var share: Double

    public init(metadata: TransferMetadata, share: Double) { self.metadata = metadata; self.share = share }
}

/// The part of WatchConnectivity that `TransferQueue` needs.
public protocol FileSender: Sendable {
    var canSend: Bool { get }
    /// Also those from before a restart of the app.
    func outgoing() -> [OutgoingFile]
    func send(_ file: URL, metadata: TransferMetadata)
    func cancel(where isUnwanted: (TransferMetadata) -> Bool)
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
        /// With the part of the file under way.
        public var sentBytes: Double
        public var totalBytes: Int
        public var waitingFiles: Int
        /// Bytes of the largest file that is not there yet.
        public var largestWaiting: Int
        public var sampleCount: Int
        /// Seconds from the first to the last sample.
        public var duration: Double
        public var gapCount: Int
        public var id: String { session.sessionID }
        /// The iPhone does not have all of it yet.
        public var isOnItsWay: Bool { state == .sending || state == .waitingForAck }

        /// Only the iPhone can say that it is all there.
        public static let maxShare = 0.99
        public var share: Double { state == .acknowledged ? 1 : totalBytes > 0 ? min(Self.maxShare, sentBytes / Double(totalBytes)) : 0 }

        public init(session: SessionInfo, state: State, sentBytes: Double, totalBytes: Int, waitingFiles: Int, largestWaiting: Int,
                    sampleCount: Int, duration: Double, gapCount: Int) {
            self.session = session; self.state = state
            self.sentBytes = sentBytes; self.totalBytes = totalBytes
            self.waitingFiles = waitingFiles; self.largestWaiting = largestWaiting
            self.sampleCount = sampleCount; self.duration = duration; self.gapCount = gapCount
        }
    }

    public enum QueueError: Error, Equatable, Sendable { case notAcknowledged }

    /// Why the iPhone is asked what it has.
    public enum Reason: Equatable, Sendable {
        /// The iPhone came back, or everything was delivered and no ack came.
        case automatic
        /// Nothing has moved for long.
        case stall
        /// The iPhone said that it lost files of this session.
        case lost(String)
        /// The player pressed the button: every session is asked about, also those that were confirmed.
        case player

        /// The system may sit on files for ever, so they are handed over anew.
        var isFresh: Bool { self == .stall || self == .player }
    }

    public enum Outcome: Equatable, Sendable { case settled, phoneFull, noAnswer }

    static let outboxFile = "outbox.json"
    /// A file the iPhone cannot keep, because it is damaged here, must not travel for ever.
    static let maxRounds = 3

    private struct Entry {
        var session: SessionInfo
        /// `nil` while the session is recorded, and when it cannot be read.
        var manifest: MotionManifest?
        /// `nil` when the session cannot be read.
        var outbox: TransferOutbox?

        func bytes(of item: TransferOutbox.Item) -> Int {
            switch item {
            case .chunk(let index):
                guard let chunks = manifest?.chunks else { return 0 }
                // Nearly always at its own place.
                if chunks.indices.contains(index), chunks[index].index == index { return chunks[index].bytes }
                return chunks.first { $0.index == index }?.bytes ?? 0
            case .jolts: return manifest?.jolts?.bytes ?? 0
            // Next to nothing.
            case .manifest, .log: return 0
            }
        }
    }

    /// Times in a row that files were delivered and the iPhone had no more than before.
    private struct Rounds { var held = 0, count = 0 }

    private let store: SessionStore
    private let sender: FileSender
    private var entries: [String: Entry] = [:]
    private var recording: String?
    private var live: String?
    private var rounds: [String: Rounds] = [:]
    /// Files would only get lost there.
    private var isPhoneFull = false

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
        cancelAll(of: id)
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

    /// Hands to the system every file it does not hold yet, the newest session first. Safe to call at any time.
    public func pump() { handOver(isFresh: false) }

    /// `isFresh`: also those the system holds already.
    private func handOver(isFresh: Bool) {
        guard sender.canSend, !isHeld, !isPhoneFull else { return }
        let outgoing = sender.outgoing()
        let newestFirst = entries.sorted { ($0.value.session.startedAt, $0.key) > ($1.value.session.startedAt, $1.key) }
        let unwanted = (isFresh ? outgoing : inTheWay(outgoing, newestFirst)).map(\.metadata)
        // The system may list a cancelled one a little longer, so it is not asked again.
        let kept = outgoing.filter { !unwanted.contains($0.metadata) }
        if !unwanted.isEmpty { sender.cancel { unwanted.contains($0) } }
        for (id, entry) in newestFirst {
            guard let outbox = entry.outbox else { continue }
            for item in outbox.pending(queued: held(kept, outbox)) {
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

    /// What the system holds of the files that are wanted now. One from before the recording went on is not among them.
    private func held(_ outgoing: [OutgoingFile], _ outbox: TransferOutbox) -> Set<TransferOutbox.Item> {
        Set(outgoing.map(\.metadata).filter { $0.sessionID == outbox.sessionID && outbox.crc32(of: $0.item) == $0.crc32 }.map(\.item))
    }

    /// Files the iPhone has already, and those of older sessions in front of a newer one. What is under way goes on: its bytes would be lost.
    private func inTheWay(_ outgoing: [OutgoingFile], _ newestFirst: [(key: String, value: Entry)]) -> [OutgoingFile] {
        let newest = recording == nil ? newestFirst.first { $0.value.outbox.map { !$0.pending(queued: held(outgoing, $0)).isEmpty } ?? false }?.value : nil
        return outgoing.filter { file in
            guard file.metadata.kind != .log, let entry = entries[file.metadata.sessionID], let outbox = entry.outbox else { return false }
            if outbox.isAcknowledged || outbox.delivered.contains(file.metadata.item) { return true }
            return file.share == 0 && newest.map { entry.session.startedAt < $0.session.startedAt } ?? false
        }
    }

    private func cancelAll(of id: String) { sender.cancel { $0.sessionID == id } }

    // MARK: Asking the iPhone

    /// Asks the iPhone what it has, believes it, and sends the rest. Only the closed sessions; the one being recorded is not whole yet.
    public func sync(_ reason: Reason, ask: @Sendable (HoldingQuestion) async -> HoldingReply) async -> Outcome {
        if reason == .player { rounds = [:] }
        if case .lost(let id) = reason, entries[id]?.outbox?.isWhole != true {
            sendAgain(id)
            return .settled
        }
        var left = entries.values.sorted { ($0.session.startedAt, $0.session.sessionID) > ($1.session.startedAt, $1.session.sessionID) }
            .compactMap(\.outbox).filter { $0.isWhole && (reason == .player || !$0.isAcknowledged) }
        var isFull = false
        while !left.isEmpty {
            let asked = left.prefix(HoldingQuestion.maxSessions)
            switch await ask(HoldingQuestion(asked.compactMap(\.claim))) {
            case .silent:
                if case .lost(let id) = reason { change(id) { $0.sendAgain() } }
                // The files may still get through. Cancelling them for a phone that is only away would waste what is under way.
                handOver(isFresh: reason == .stall)
                return .noAnswer
            case .notUnderstood:
                askTheOldWay(reason)
                return .settled
            case .answer(let answer):
                let told = Set(answer.sessions.map(\.sessionID))
                for outbox in asked { answer.sessions.first { $0.sessionID == outbox.sessionID }.map { settle($0, asked: outbox) } }
                isFull = answer.isFull
                let before = left.count
                left.removeAll { told.contains($0.sessionID) }
                guard left.count < before else { return .noAnswer }
            }
        }
        isPhoneFull = isFull
        handOver(isFresh: reason.isFresh)
        // Without room, but with everything that is here, nothing is wrong.
        return isFull && entries.values.contains { $0.outbox?.isAcknowledged == false } ? .phoneFull : .settled
    }

    private func settle(_ holding: SessionHolding, asked: TransferOutbox) {
        let id = asked.sessionID
        guard var outbox = entries[id]?.outbox else { return }
        let lost = outbox.settle(with: holding, asked: asked)
        if outbox.isAcknowledged {
            rounds[id] = nil
        } else if !lost.isEmpty {
            var round = rounds[id] ?? Rounds()
            // `delivered` is now what the iPhone holds.
            round = outbox.delivered.count > round.held ? Rounds(held: outbox.delivered.count, count: 1) : Rounds(held: round.held, count: round.count + 1)
            rounds[id] = round
            guard round.count <= Self.maxRounds else { return }
        }
        change(id) { $0 = outbox }
        if outbox.isAcknowledged { cancelAll(of: id) }
    }

    /// An iPhone app from before the question skips what it has and answers with an ack.
    private func askTheOldWay(_ reason: Reason) {
        switch reason {
        case .automatic, .stall: break
        case .lost(let id): change(id) { $0.sendAgain() }
        case .player: for id in entries.keys { change(id) { $0.sendAgain() } }
        }
        handOver(isFresh: reason.isFresh)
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
        if matched { cancelAll(of: ack.sessionID) }
        return matched
    }

    /// The iPhone lost files and cannot be asked which.
    public func sendAgain(_ id: String) {
        change(id) { $0.sendAgain() }
        pump()
    }

    public func delete(_ id: String) throws {
        guard entries[id]?.outbox?.isAcknowledged == true else { throw QueueError.notAcknowledged }
        cancelAll(of: id)
        try store.delete(session: id)
        entries[id] = nil
    }

    /// The finished sessions, newest first.
    public func items() -> [Item] {
        let outgoing = sender.outgoing()
        return entries.values.filter { $0.outbox?.isWhole != false }.map { item($0, outgoing) }
            .sorted { ($0.session.startedAt, $0.id) > ($1.session.startedAt, $1.id) }
    }

    private func item(_ entry: Entry, _ outgoing: [OutgoingFile]) -> Item {
        let all = entry.outbox?.items ?? [], waiting = entry.outbox?.pending(queued: []) ?? []
        let total = all.reduce(0) { $0 + entry.bytes(of: $1) }
        let sizes = waiting.map(entry.bytes)
        let state: State
        if let outbox = entry.outbox {
            state = outbox.isAcknowledged ? .acknowledged : waiting.isEmpty ? .waitingForAck : .sending
        } else {
            state = .damaged
        }
        var underWay = 0.0
        for file in outgoing where file.share > 0 && file.metadata.sessionID == entry.session.sessionID {
            let item = file.metadata.item
            if waiting.contains(item), entry.outbox?.crc32(of: item) == file.metadata.crc32 { underWay += min(1, file.share) * Double(entry.bytes(of: item)) }
        }
        let sent = Double(total - sizes.reduce(0, +)) + underWay
        return Item(session: entry.session, state: state, sentBytes: min(sent, Double(total)), totalBytes: total, waitingFiles: waiting.count,
                    largestWaiting: sizes.max() ?? 0, sampleCount: entry.manifest?.sampleCount ?? 0,
                    duration: entry.manifest.map { $0.lastT - $0.firstT } ?? 0, gapCount: entry.manifest?.gaps.count ?? 0)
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
