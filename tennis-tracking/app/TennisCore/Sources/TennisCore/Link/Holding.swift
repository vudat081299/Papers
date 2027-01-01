import Foundation

/// Watch to iPhone: what do you have of these closed sessions? Each is named by what its ack would have to say.
public struct HoldingQuestion: Equatable, Sendable {
    /// The iPhone reads all samples of each before it answers, and the Watch waits only so long.
    /// Together with `HoldingAnswer.maxChunkBytes` this also keeps both ways below the 65,536 bytes of one message.
    public static let maxSessions = 10

    public var sessions: [SyncAck]

    public init(_ sessions: [SyncAck]) { self.sessions = sessions }

    init?(dictionary: [String: Any]) {
        guard let list = dictionary["sessions"] as? [Any] else { return nil }
        sessions = list.compactMap { ($0 as? [String: Any]).flatMap(SyncAck.init(claim:)) }
    }

    var dictionary: [String: Any] { ["type": "have", "sessions": sessions.map(\.claim)] }
}

/// What the iPhone holds of one session, read from its disk.
public struct SessionHolding: Equatable, Sendable {
    public enum State: Equatable, Sendable {
        /// Everything, and exactly this.
        case whole(SyncAck)
        /// The player deleted it on the iPhone, which wants nothing more of it.
        case deleted(SyncAck)
        /// Checksums of what is there; nothing for a session the iPhone does not know.
        case parts(chunks: [Int: UInt32], manifest: UInt32?, jolts: UInt32?)
    }

    public var sessionID: String
    public var state: State

    public init(sessionID: String, state: State) { self.sessionID = sessionID; self.state = state }

    /// The confirmation in it, worth as much as an ack.
    public var ack: SyncAck? {
        switch state {
        case .whole(let ack), .deleted(let ack): return ack
        case .parts: return nil
        }
    }

    /// The checksum of this file on the iPhone.
    func crc32(of item: TransferOutbox.Item) -> UInt32? {
        guard case .parts(let chunks, let manifest, let jolts) = state else { return nil }
        switch item {
        case .chunk(let index): return chunks[index]
        case .manifest: return manifest
        case .jolts: return jolts
        case .log: return nil
        }
    }

    public var chunkBytes: Int {
        if case .parts(let chunks, _, _) = state { return chunks.count * Self.entrySize } else { return 0 }
    }

    private static let entrySize = 8

    init?(dictionary: [String: Any]) {
        guard let id = dictionary["session_id"] as? String else { return nil }
        sessionID = id
        switch dictionary["state"] as? String {
        case "whole":
            guard let ack = SyncAck(claim: dictionary) else { return nil }
            state = .whole(ack)
        case "deleted":
            guard let ack = SyncAck(claim: dictionary) else { return nil }
            state = .deleted(ack)
        case "parts":
            guard let chunks = Self.chunks(dictionary["chunks"] as? Data ?? Data()) else { return nil }
            state = .parts(chunks: chunks, manifest: checksum(dictionary["manifest_crc32"]), jolts: checksum(dictionary["jolts_crc32"]))
        default: return nil
        }
    }

    var dictionary: [String: Any] {
        switch state {
        case .whole(let ack): return ack.claim.merging(["state": "whole"]) { $1 }
        case .deleted(let ack): return ack.claim.merging(["state": "deleted"]) { $1 }
        case .parts(let chunks, let manifest, let jolts):
            var result: [String: Any] = ["session_id": sessionID, "state": "parts", "chunks": Self.data(chunks)]
            result["manifest_crc32"] = manifest.map { Int64($0) }
            result["jolts_crc32"] = jolts.map { Int64($0) }
            return result
        }
    }

    /// Packed, because a session of hours has hundreds of them.
    private static func data(_ chunks: [Int: UInt32]) -> Data {
        chunks.sorted { $0.key < $1.key }.reduce(into: Data()) { data, chunk in
            for value in [UInt32(clamping: chunk.key), chunk.value] { withUnsafeBytes(of: value.littleEndian) { data.append(contentsOf: $0) } }
        }
    }

    private static func chunks(_ data: Data) -> [Int: UInt32]? {
        guard data.count % entrySize == 0 else { return nil }
        let bytes = [UInt8](data)
        func value(_ at: Int) -> UInt32 { (0..<4).reduce(0) { $0 | UInt32(bytes[at + $1]) << UInt32(8 * $1) } }
        return Dictionary(stride(from: 0, to: bytes.count, by: entrySize).map { (Int(value($0)), value($0 + 4)) }, uniquingKeysWith: { $1 })
    }
}

/// The iPhone's answer. A session it leaves out did not fit and has to be asked for again.
public struct HoldingAnswer: Equatable, Sendable {
    public static let maxChunkBytes = 40_000

    public private(set) var sessions: [SessionHolding] = []
    /// The iPhone has no room for more files.
    public var isFull: Bool
    private var room = Self.maxChunkBytes

    public init(isFull: Bool) { self.isFull = isFull }

    /// `false` when it does not fit any more.
    public mutating func add(_ holding: SessionHolding) -> Bool {
        // One session alone is always told, or asking would never end.
        guard sessions.isEmpty || holding.chunkBytes <= room else { return false }
        room -= holding.chunkBytes
        sessions.append(holding)
        return true
    }

    public var dictionary: [String: Any] {
        var result: [String: Any] = ["ok": true, "sessions": sessions.map(\.dictionary)]
        if isFull { result["full"] = true }
        return result
    }

    public init?(dictionary: [String: Any]) {
        guard let list = dictionary["sessions"] as? [Any] else { return nil }
        isFull = dictionary["full"] as? Bool ?? false
        sessions = list.compactMap { ($0 as? [String: Any]).flatMap(SessionHolding.init(dictionary:)) }
    }

    public static func == (a: HoldingAnswer, b: HoldingAnswer) -> Bool { a.sessions == b.sessions && a.isFull == b.isFull }
}

public enum HoldingReply: Equatable, Sendable {
    case answer(HoldingAnswer)
    /// An iPhone app from before this question.
    case notUnderstood
    /// Out of reach, or no answer in time.
    case silent

    public init(dictionary: [String: Any]) { self = HoldingAnswer(dictionary: dictionary).map(HoldingReply.answer) ?? .notUnderstood }
}

extension SyncAck {
    /// The id becomes a folder name on the iPhone, so accept nothing but a UUID.
    fileprivate init?(claim: [String: Any]) {
        guard let ack = SyncAck(dictionary: claim), let id = UUID(uuidString: ack.sessionID) else { return nil }
        self.init(sessionID: id.uuidString.lowercased(), sampleCount: ack.sampleCount, manifestCRC32: ack.manifestCRC32)
    }

    fileprivate var claim: [String: Any] { dictionary.filter { $0.key != "type" } }
}

private func checksum(_ value: Any?) -> UInt32? { number(value).flatMap(UInt32.init(exactly:)) }
