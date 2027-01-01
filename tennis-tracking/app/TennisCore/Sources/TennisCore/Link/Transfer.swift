import Foundation

/// iPhone side: what has arrived of one session. `Codable`, so it survives a restart between two files.
/// Chunks and manifest may arrive in any order.
public struct TransferLedger: Codable, Equatable, Sendable {
    public private(set) var received: [Int: MotionChunkInfo] = [:]
    public private(set) var jolts: JoltFileInfo?
    public private(set) var manifest: MotionManifest?

    public init() {}

    /// Checks the file and records it. `false`: this exact chunk is already here, do not store it again.
    /// `true`: store it, replacing any older file with the same index. Throws when the file is damaged or
    /// is not the chunk the manifest promises.
    public mutating func receiveChunk(index: Int, data: Data) throws -> Bool {
        let info = try MotionFile.info(data)
        guard info.index == index else { throw MotionFileError.wrongIndex(expected: index, found: info.index) }
        if received[index] == info { return false }
        if let promised = manifest?.chunks.first(where: { $0.index == index }), promised != info {
            throw MotionFileError.checksumMismatch(expected: promised.crc32, found: info.crc32)
        }
        received[index] = info
        return true
    }

    /// A session that went on after a Stop sends the file again, longer than before. `false`: this exact file is already here.
    public mutating func receiveJolts(_ data: Data) throws -> Bool {
        guard let info = JoltFile.info(data) else { throw MotionFileError.notClosed }
        defer { jolts = info }
        return jolts != info
    }

    public mutating func receiveManifest(_ manifest: MotionManifest) {
        self.manifest = manifest
        let promised = Dictionary(manifest.chunks.map { ($0.index, $0) }, uniquingKeysWith: { $1 })
        // A chunk it says nothing about stays: the Watch went on with the session and the next manifest will promise it.
        received = received.filter { promised[$0.key] == nil || promised[$0.key] == $0.value }
    }

    /// Everything the Watch may delete once it is acknowledged.
    public var isComplete: Bool { hasMotion && hasPromisedJolts }

    /// Everything the analysis reads.
    public var hasMotion: Bool {
        guard let manifest else { return false }
        return missing.isEmpty && manifest.sampleCount == manifest.chunks.reduce(0) { $0 + $1.count }
    }

    /// `false` while the file here is of another part of the session than the manifest.
    public var hasPromisedJolts: Bool { manifest.map { $0.jolts == nil || $0.jolts == jolts } ?? false }

    /// `false` for a chunk after an earlier Stop: the Watch is recording again, and only its next manifest makes the session whole.
    public func promises(_ index: Int) -> Bool { manifest?.chunks.contains { $0.index == index } ?? false }

    /// Chunks promised by the manifest and not here yet; empty while the manifest is unknown.
    public var missing: [Int] {
        guard let manifest else { return [] }
        return manifest.chunks.filter { received[$0.index] != $0 }.map(\.index)
    }

    public var sampleCount: Int { received.values.reduce(0) { $0 + $1.count } }

    /// What to tell a Watch that asks. `claim`: the recording as the Watch has it. `manifestCRC32`: of the manifest here.
    public func holding(for claim: SyncAck, manifestCRC32: UInt32?) -> SessionHolding {
        if isComplete, let manifest, manifestCRC32 == claim.manifestCRC32 {
            let ack = SyncAck(sessionID: claim.sessionID, sampleCount: manifest.sampleCount, manifestCRC32: claim.manifestCRC32)
            return SessionHolding(sessionID: claim.sessionID, state: .whole(ack))
        }
        return SessionHolding(sessionID: claim.sessionID, state: .parts(chunks: received.mapValues(\.crc32), manifest: manifestCRC32, jolts: jolts?.crc32))
    }
}

/// Watch side: what is left to send of one session. While it is recorded only its closed chunks are known; the manifest makes it whole.
public struct TransferOutbox: Codable, Equatable, Sendable {
    public enum Item: Hashable, Codable, Sendable {
        case chunk(Int)
        /// Known only when the recording is over.
        case jolts
        case manifest
        /// Sent along, never waited for.
        case log
    }

    public let sessionID: String
    public private(set) var sampleCount: Int
    /// CRC-32 of the bytes of `manifest.json`; `nil` while the session is recorded.
    public private(set) var manifestCRC32: UInt32?
    public private(set) var chunks: [Int]
    /// CRC-32 of each chunk: a delivered chunk counts only while the file is still the same. `nil` in files of older versions.
    private var checksums: [Int: UInt32]?
    /// `nil` without such a file.
    private var joltsCRC32: UInt32?
    /// Files the system reports as delivered. Not proof that the iPhone stored them: only the ack is.
    public private(set) var delivered: Set<Item> = []
    public private(set) var isAcknowledged = false

    public init(manifest: MotionManifest, manifestData: Data) {
        sessionID = manifest.sessionID
        sampleCount = manifest.sampleCount
        manifestCRC32 = CRC32.checksum(manifestData)
        joltsCRC32 = manifest.jolts?.crc32
        chunks = manifest.chunks.map(\.index)
        checksums = Dictionary(manifest.chunks.map { ($0.index, $0.crc32) }, uniquingKeysWith: { $1 })
    }

    /// A session that is being recorded.
    public init(recording sessionID: String) {
        self.sessionID = sessionID
        sampleCount = 0
        chunks = []
        checksums = [:]
    }

    /// The manifest is known, so nothing will be added any more.
    public var isWhole: Bool { manifestCRC32 != nil }

    /// Everything in sending order. The analysis waits for the manifest, and only the ack for the jolts.
    public var items: [Item] { chunks.map(Item.chunk) + (isWhole ? [.manifest] : []) + (joltsCRC32 == nil ? [] : [.jolts]) }

    /// The checksum a file must have to be this item.
    public func crc32(of item: Item) -> UInt32? {
        switch item {
        case .chunk(let index): return checksums?[index]
        case .jolts: return joltsCRC32
        case .manifest: return manifestCRC32
        case .log: return nil
        }
    }

    /// One more chunk of a session that is being recorded. In any order; one that is known already changes nothing.
    public mutating func add(_ chunk: MotionChunkInfo) {
        guard !isWhole, checksums?[chunk.index] != chunk.crc32 else { return }
        if checksums?[chunk.index] == nil {
            chunks.append(chunk.index)
            chunks.sort()
        }
        checksums?[chunk.index] = chunk.crc32
        delivered.remove(.chunk(chunk.index))
    }

    /// The same session when it is recorded again: without its manifest, with every chunk the iPhone has still delivered.
    public func reopened() -> TransferOutbox {
        var outbox = TransferOutbox(recording: sessionID)
        guard let checksums else { return outbox }
        outbox.chunks = chunks
        outbox.checksums = checksums
        // The iPhone acknowledges only what it has in full.
        outbox.delivered = Set(chunks.map(Item.chunk).filter { isAcknowledged || delivered.contains($0) })
        return outbox
    }

    /// Takes over what an earlier outbox of the session knows. A delivered file that has changed since must be sent again.
    public mutating func adopt(_ earlier: TransferOutbox) {
        guard earlier.sessionID == sessionID else { return }
        if earlier.manifestCRC32 == manifestCRC32 {
            delivered.formUnion(earlier.delivered)
            isAcknowledged = isAcknowledged || earlier.isAcknowledged
        } else {
            let there = earlier.reopened()
            delivered.formUnion(there.delivered.filter { items.contains($0) && there.crc32(of: $0) == crc32(of: $0) })
        }
    }

    /// Items to hand to the system now. `queued` are the ones it already holds.
    public func pending(queued: Set<Item>) -> [Item] {
        isAcknowledged ? [] : items.filter { !delivered.contains($0) && !queued.contains($0) }
    }

    public mutating func markDelivered(_ item: Item) {
        if items.contains(item) { delivered.insert(item) }
    }

    /// What the iPhone would have to confirm. `nil` while the session is recorded.
    public var claim: SyncAck? { manifestCRC32.map { SyncAck(sessionID: sessionID, sampleCount: sampleCount, manifestCRC32: $0) } }

    /// Takes over what the iPhone really has. `asked`: this outbox when the question left; what arrived after that is newer than the answer.
    /// Returns the files that were delivered and are not there.
    public mutating func settle(with there: SessionHolding, asked: TransferOutbox) -> Set<Item> {
        guard there.sessionID == sessionID, manifestCRC32 == asked.manifestCRC32 else { return [] }
        if let ack = there.ack, acknowledge(ack) { return [] }
        if isAcknowledged, !asked.isAcknowledged { return [] }
        let held = Set(items.filter { crc32(of: $0) != nil && there.crc32(of: $0) == crc32(of: $0) })
        let before = asked.isAcknowledged ? Set(items) : asked.delivered
        let since = delivered.subtracting(before)
        // The iPhone lost a session it had confirmed, for instance with its app.
        isAcknowledged = false
        delivered = held.union(since)
        return before.subtracting(held)
    }

    /// An iPhone that only says that files are lost: nothing counts as delivered until it is acknowledged.
    public mutating func sendAgain() {
        if !isAcknowledged { delivered = [] }
    }

    /// `true` when the ack is for exactly this recording. Only then may the session be deleted.
    public mutating func acknowledge(_ ack: SyncAck) -> Bool {
        guard ack.sessionID == sessionID, ack.sampleCount == sampleCount, ack.manifestCRC32 == manifestCRC32 else {
            return false
        }
        isAcknowledged = true
        return true
    }
}
