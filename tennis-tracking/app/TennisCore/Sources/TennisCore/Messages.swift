import Foundation

/// WatchConnectivity payloads of SPEC section 3. `dictionary` holds property-list types only.
public enum LinkMessage: Equatable, Sendable {
    case start(SessionInfo)
    case stop
    case status(WatchStatus)
    case ack(SyncAck)

    public init?(dictionary: [String: Any]) {
        switch dictionary["type"] as? String {
        case "start":
            guard let session = (dictionary["session"] as? [String: Any]).flatMap(SessionInfo.init(dictionary:)) else {
                return nil
            }
            self = .start(session)
        case "stop": self = .stop
        case "status":
            guard let status = WatchStatus(dictionary: dictionary) else { return nil }
            self = .status(status)
        case "ack":
            guard let ack = SyncAck(dictionary: dictionary) else { return nil }
            self = .ack(ack)
        default: return nil
        }
    }

    public var dictionary: [String: Any] {
        switch self {
        case .start(let session): return ["type": "start", "session": session.dictionary]
        case .stop: return ["type": "stop"]
        case .status(let status): return status.dictionary
        case .ack(let ack): return ack.dictionary
        }
    }
}

/// Answer to `start` (and `stop`).
public struct LinkReply: Equatable, Sendable {
    public var ok: Bool
    /// Empty when `ok`; otherwise a sentence that can be shown to the player.
    public var reason: String

    public init(ok: Bool, reason: String = "") { self.ok = ok; self.reason = reason }

    public init?(dictionary: [String: Any]) {
        guard let ok = dictionary["ok"] as? Bool else { return nil }
        self.init(ok: ok, reason: dictionary["reason"] as? String ?? "")
    }

    public var dictionary: [String: Any] { ["ok": ok, "reason": reason] }
}

public enum WatchState: String, Codable, Sendable { case ready, starting, recording, saving, failed }

public struct WatchStatus: Equatable, Sendable {
    /// Empty when no session is running.
    public var sessionID: String
    public var state: WatchState
    public var sampleCount: Int
    public var rateHz: Double
    /// 0–1, or −1 when unknown.
    public var battery: Double
    /// Files waiting to reach the iPhone.
    public var queued: Int

    public init(sessionID: String, state: WatchState, sampleCount: Int, rateHz: Double, battery: Double, queued: Int) {
        self.sessionID = sessionID; self.state = state; self.sampleCount = sampleCount
        self.rateHz = rateHz; self.battery = battery; self.queued = queued
    }

    public init?(dictionary: [String: Any]) {
        guard let sessionID = dictionary["session_id"] as? String,
              let state = (dictionary["state"] as? String).flatMap(WatchState.init(rawValue:)),
              let samples = number(dictionary["sample_count"]), let rate = number(dictionary["rate_hz"]),
              let battery = number(dictionary["battery"]), let queued = number(dictionary["queued"]) else { return nil }
        self.init(sessionID: sessionID, state: state, sampleCount: Int(samples), rateHz: rate,
                  battery: battery, queued: Int(queued))
    }

    public var dictionary: [String: Any] {
        ["type": "status", "session_id": sessionID, "state": state.rawValue, "sample_count": sampleCount,
         "rate_hz": rateHz, "battery": battery, "queued": queued]
    }
}

public struct SyncAck: Codable, Equatable, Sendable {
    public var sessionID: String
    public var sampleCount: Int
    /// CRC-32 of the bytes of `manifest.json` as received.
    public var manifestCRC32: UInt32

    public init(sessionID: String, sampleCount: Int, manifestCRC32: UInt32) {
        self.sessionID = sessionID; self.sampleCount = sampleCount; self.manifestCRC32 = manifestCRC32
    }

    public init?(dictionary: [String: Any]) {
        guard let sessionID = dictionary["session_id"] as? String, let samples = number(dictionary["sample_count"]),
              let crc = number(dictionary["manifest_crc32"]).flatMap(UInt32.init(exactly:)) else { return nil }
        self.init(sessionID: sessionID, sampleCount: Int(samples), manifestCRC32: crc)
    }

    public var dictionary: [String: Any] {
        ["type": "ack", "session_id": sessionID, "sample_count": sampleCount, "manifest_crc32": Int64(manifestCRC32)]
    }
}

/// Metadata of one `transferFile`. For a manifest, `index` is the number of chunks, `count` the number of samples
/// and `crc32` the checksum of the file. `session` lets the iPhone create a session that the Watch started alone.
public struct TransferMetadata: Equatable, Sendable {
    public enum Kind: String, Sendable { case chunk, manifest }

    public var kind: Kind
    public var sessionID: String
    public var index: Int
    public var crc32: UInt32
    public var count: Int
    public var session: SessionInfo?

    public init(kind: Kind, sessionID: String, index: Int, crc32: UInt32, count: Int, session: SessionInfo? = nil) {
        self.kind = kind; self.sessionID = sessionID; self.index = index
        self.crc32 = crc32; self.count = count; self.session = session
    }

    public init?(dictionary: [String: Any]) {
        guard let kind = (dictionary["type"] as? String).flatMap(Kind.init(rawValue:)),
              // The id becomes a folder name, so accept nothing but a UUID.
              let id = (dictionary["session_id"] as? String).flatMap(UUID.init(uuidString:)),
              let index = number(dictionary["index"]),
              let crc = number(dictionary["crc32"]).flatMap(UInt32.init(exactly:)),
              let count = number(dictionary["count"]) else { return nil }
        self.init(kind: kind, sessionID: id.uuidString.lowercased(), index: Int(index), crc32: crc, count: Int(count),
                  session: (dictionary["session"] as? [String: Any]).flatMap(SessionInfo.init(dictionary:)))
    }

    public var dictionary: [String: Any] {
        var result: [String: Any] = ["type": kind.rawValue, "session_id": sessionID, "index": index,
                                     "crc32": Int64(crc32), "count": count]
        if let session { result["session"] = session.dictionary }
        return result
    }

    public var item: TransferOutbox.Item { kind == .manifest ? .manifest : .chunk(index) }
}

extension SessionInfo {
    /// Same keys as `session.json`; empty fields are left out because a property list has no null.
    public var dictionary: [String: Any] {
        var result: [String: Any] = ["schema": schema, "session_id": sessionID, "player_id": playerID,
                                     "racket_hand": racketHand.rawValue, "watch_wrist": watchWrist.rawValue,
                                     "started_at": startedAt]
        result["watch_model"] = watchModel
        result["phone_model"] = phoneModel
        result["drill"] = drill
        return result
    }

    public init?(dictionary: [String: Any]) {
        guard number(dictionary["schema"]) == Double(TennisConfig.schema),
              let id = (dictionary["session_id"] as? String).flatMap(UUID.init(uuidString:)),
              let playerID = dictionary["player_id"] as? String,
              let racketHand = (dictionary["racket_hand"] as? String).flatMap(Hand.init(rawValue:)),
              let watchWrist = (dictionary["watch_wrist"] as? String).flatMap(Hand.init(rawValue:)),
              let startedAt = dictionary["started_at"] as? String else { return nil }
        self.init(sessionID: id.uuidString.lowercased(), playerID: playerID, racketHand: racketHand, watchWrist: watchWrist,
                  startedAt: startedAt, watchModel: dictionary["watch_model"] as? String,
                  phoneModel: dictionary["phone_model"] as? String, drill: dictionary["drill"] as? String)
    }
}

/// Numbers come back as `NSNumber` on Apple platforms and as plain Swift types on Linux.
private func number(_ value: Any?) -> Double? {
    switch value {
    case let value as Double: return value.isFinite ? value : nil
    case let value as Int: return Double(value)
    case let value as Int64: return Double(value)
    case let value as UInt32: return Double(value)
    case let value as NSNumber: return value.doubleValue.isFinite ? value.doubleValue : nil
    default: return nil
    }
}
