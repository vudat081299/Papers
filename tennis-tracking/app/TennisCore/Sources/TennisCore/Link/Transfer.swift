import Foundation

/// iPhone side: what has arrived of one session. `Codable`, so it survives a restart between two files.
/// Chunks and manifest may arrive in any order.
public struct TransferLedger: Codable, Equatable, Sendable {
    public private(set) var received: [Int: MotionChunkInfo] = [:]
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

    public mutating func receiveManifest(_ manifest: MotionManifest) {
        self.manifest = manifest
        let promised = Dictionary(manifest.chunks.map { ($0.index, $0) }, uniquingKeysWith: { $1 })
        received = received.filter { promised[$0.key] == $0.value }
    }

    public var isComplete: Bool {
        guard let manifest else { return false }
        return missing.isEmpty && manifest.sampleCount == manifest.chunks.reduce(0) { $0 + $1.count }
    }

    /// Chunks promised by the manifest and not here yet; empty while the manifest is unknown.
    public var missing: [Int] {
        guard let manifest else { return [] }
        return manifest.chunks.filter { received[$0.index] != $0 }.map(\.index)
    }

    public var sampleCount: Int { received.values.reduce(0) { $0 + $1.count } }
}

/// Watch side: what is left to send of one finished session.
public struct TransferOutbox: Codable, Equatable, Sendable {
    public enum Item: Hashable, Codable, Sendable {
        case chunk(Int)
        case manifest
        /// Sent along, never waited for.
        case log
    }

    public let sessionID: String
    public let sampleCount: Int
    /// CRC-32 of the bytes of `manifest.json`.
    public let manifestCRC32: UInt32
    public let chunks: [Int]
    /// Files the system reports as delivered. Not proof that the iPhone stored them: only the ack is.
    public private(set) var delivered: Set<Item> = []
    public private(set) var isAcknowledged = false

    public init(manifest: MotionManifest, manifestData: Data) {
        sessionID = manifest.sessionID
        sampleCount = manifest.sampleCount
        manifestCRC32 = CRC32.checksum(manifestData)
        chunks = manifest.chunks.map(\.index)
    }

    /// Everything in sending order, the manifest last.
    public var items: [Item] { chunks.map(Item.chunk) + [.manifest] }

    /// Items to hand to the system now. `queued` are the ones it already holds.
    public func pending(queued: Set<Item>) -> [Item] {
        isAcknowledged ? [] : items.filter { !delivered.contains($0) && !queued.contains($0) }
    }

    public mutating func markDelivered(_ item: Item) {
        if items.contains(item) { delivered.insert(item) }
    }

    /// "Gửi lại": nothing counts as delivered until it is acknowledged.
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
