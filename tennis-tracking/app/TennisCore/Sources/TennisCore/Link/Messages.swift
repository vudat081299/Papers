import Foundation

/// WatchConnectivity payloads of SPEC section 3. `dictionary` holds property-list types only.
public enum LinkMessage: Equatable, Sendable {
    /// `byPlayer`: the player asked for it just now, so it may go on with a session that was stopped on the wrist.
    /// `resume`: the iPhone has this session from before, so a Watch that lost it must not begin it a second time.
    case start(SessionInfo, byPlayer: Bool, resume: Bool = false)
    /// Carries the id, so a late one cannot end another session.
    case stop(sessionID: String)
    case status(WatchStatus)
    case ack(SyncAck)
    case phone(PhoneState)
    case block(BlockPress)
    case request(PhoneRequest)
    /// The iPhone lost files of this session, for instance because it was full.
    case resend(sessionID: String)

    public init?(dictionary: [String: Any]) {
        switch dictionary["type"] as? String {
        case "start":
            guard let session = (dictionary["session"] as? [String: Any]).flatMap(SessionInfo.init(dictionary:)) else {
                return nil
            }
            self = .start(session, byPlayer: dictionary["by_player"] as? Bool ?? false, resume: dictionary["resume"] as? Bool ?? false)
        case "stop":
            guard let id = dictionary["session_id"] as? String else { return nil }
            self = .stop(sessionID: id)
        case "status":
            guard let status = WatchStatus(dictionary: dictionary) else { return nil }
            self = .status(status)
        case "ack":
            guard let ack = SyncAck(dictionary: dictionary) else { return nil }
            self = .ack(ack)
        case "phone":
            guard let state = PhoneState(dictionary: dictionary) else { return nil }
            self = .phone(state)
        case "block":
            guard let press = BlockPress(dictionary: dictionary) else { return nil }
            self = .block(press)
        case "request":
            guard let request = PhoneRequest(dictionary: dictionary) else { return nil }
            self = .request(request)
        case "resend":
            guard let id = dictionary["session_id"] as? String else { return nil }
            self = .resend(sessionID: id)
        default: return nil
        }
    }

    public var dictionary: [String: Any] {
        switch self {
        case .start(let session, let byPlayer, let resume):
            var result: [String: Any] = ["type": "start", "session": session.dictionary, "by_player": byPlayer]
            if resume { result["resume"] = true }
            return result
        case .stop(let id): return ["type": "stop", "session_id": id]
        case .status(let status): return status.dictionary
        case .ack(let ack): return ack.dictionary
        case .phone(let state): return state.dictionary
        case .block(let press): return press.dictionary
        case .request(let request): return request.dictionary
        case .resend(let id): return ["type": "resend", "session_id": id]
        }
    }
}

/// Who plays, as chosen on the iPhone. Left with the system, so that a Start on the Watch knows it too.
public struct LinkPlayer: Codable, Equatable, Sendable {
    public var playerID: String
    public var racketHand: Hand
    private static let key = "player"

    public init(playerID: String, racketHand: Hand) { self.playerID = playerID; self.racketHand = racketHand }

    public init?(context: [String: Any]) {
        guard let player = context[Self.key] as? [String: Any], let id = player["player_id"] as? String, !id.isEmpty,
              let hand = (player["racket_hand"] as? String).flatMap(Hand.init(rawValue:)) else { return nil }
        self.init(playerID: id, racketHand: hand)
    }

    /// The system keeps one context, so the player goes beside the last `PhoneState`. `unix`: when this player was first sent, see `SentPlayer`.
    public func added(to context: [String: Any], at unix: Double) -> [String: Any] {
        context.merging([Self.key: ["player_id": playerID, "racket_hand": racketHand.rawValue, "sent_at": unix] as [String: Any]]) { $1 }
    }
}

/// The player a Watch was last told about.
public struct SentPlayer: Codable, Equatable, Sendable {
    public let player: LinkPlayer
    /// Unix time.
    public let sentAt: Double

    /// The same as `last` while the player is the same: then nothing has to be sent.
    public static func next(_ player: LinkPlayer, after last: SentPlayer?, now: Double) -> SentPlayer {
        if let last, last.player == player { return last }
        return SentPlayer(player: player, sentAt: now)
    }
}

/// Answer to `start`, `stop` and `request`.
public struct LinkReply: Equatable, Sendable {
    public var ok: Bool
    /// Empty when `ok`; otherwise a sentence that can be shown to the player.
    public var reason: String
    /// A refusal the iPhone treats differently from the others, see `gone`.
    public var code: String?

    /// Asked to go on with a session the Watch no longer has.
    public static let gone = "gone"

    public init(ok: Bool, reason: String = "", code: String? = nil) { self.ok = ok; self.reason = reason; self.code = code }

    public init?(dictionary: [String: Any]) {
        guard let ok = dictionary["ok"] as? Bool else { return nil }
        self.init(ok: ok, reason: dictionary["reason"] as? String ?? "", code: dictionary["code"] as? String)
    }

    public var dictionary: [String: Any] {
        var result: [String: Any] = ["ok": ok, "reason": reason]
        result["code"] = code
        return result
    }
}

public enum WatchState: String, Codable, Sendable { case ready, starting, recording, saving, failed }

/// The swings of the last seconds, told again in every status, so that one that gets lost takes none of them with it.
public struct RecentSwings: Equatable, Sendable {
    /// Longer than the film waits for the Watch, so that a silence of a minute loses none.
    public static let seconds = 130.0

    public var times: [Double]
    /// Every swing before this moment is known.
    public var until: Double

    public init(_ swings: [Double], until: Double) {
        times = swings.filter { $0 > until - Self.seconds }
        self.until = until
    }

    /// The same swings on a clock that is ahead by `seconds`.
    public func moved(by seconds: Double) -> RecentSwings {
        var result = self
        result.times = times.map { $0 + seconds }
        result.until += seconds
        return result
    }
}

/// What is wrong on the Watch, for the iPhone to explain.
public enum WatchTrouble: String, Sendable {
    case noSamples = "no_samples", batteryLow = "battery_low", storageLow = "storage_low", slowSamples = "slow_samples", gaps

    /// The others cost a few strokes at most.
    public var isUrgent: Bool { self == .noSamples || self == .batteryLow }

    /// `nil` for what the iPhone knows by itself.
    public init?(_ issue: RecordingIssue) {
        switch issue {
        case .noSamples: self = .noSamples
        case .batteryLow: self = .batteryLow
        case .slowSamples: self = .slowSamples
        case .gaps: self = .gaps
        case .camera, .otherWrist: return nil
        }
    }
}

/// Stretches of a recording without samples.
public struct WatchGaps: Equatable, Sendable {
    public var count: Int
    public var seconds: Double

    public init(count: Int, seconds: Double) { self.count = count; self.seconds = seconds }
}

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
    /// The wrist set in the Watch's own settings; `nil` from an app that does not say.
    public var wrist: Hand?
    /// Why it is not recording, as a sentence for the player. Empty when there is nothing to say.
    public var problem: String
    /// In Unix time. `nil` while nothing is recorded and on the wrist without the racket.
    public var swings: RecentSwings?
    /// The session that was stopped a short while ago and can go on. `nil` while recording.
    public var lastSession: String?
    /// Worst first.
    public var troubles: [WatchTrouble] = []
    /// `nil` without any.
    public var gaps: WatchGaps?

    public init(sessionID: String, state: WatchState, sampleCount: Int, rateHz: Double, battery: Double, queued: Int,
                wrist: Hand? = nil, problem: String = "", swings: RecentSwings? = nil, lastSession: String? = nil) {
        self.sessionID = sessionID; self.state = state; self.sampleCount = sampleCount
        self.rateHz = rateHz; self.battery = battery; self.queued = queued
        self.wrist = wrist; self.problem = problem; self.swings = swings; self.lastSession = lastSession
    }

    public init?(dictionary: [String: Any]) {
        guard let sessionID = dictionary["session_id"] as? String,
              let state = (dictionary["state"] as? String).flatMap(WatchState.init(rawValue:)),
              let samples = number(dictionary["sample_count"]), let rate = number(dictionary["rate_hz"]),
              let battery = number(dictionary["battery"]), let queued = number(dictionary["queued"]) else { return nil }
        self.init(sessionID: sessionID, state: state, sampleCount: Int(samples), rateHz: rate,
                  battery: battery, queued: Int(queued), wrist: (dictionary["watch_wrist"] as? String).flatMap(Hand.init(rawValue:)),
                  problem: dictionary["problem"] as? String ?? "", swings: RecentSwings(dictionary: dictionary),
                  lastSession: dictionary["last_session"] as? String)
        // One that only a newer Watch app knows is left out.
        troubles = (dictionary["troubles"] as? [Any] ?? []).compactMap { ($0 as? String).flatMap(WatchTrouble.init(rawValue:)) }
        if let count = whole(dictionary["gap_count"]), count > 0, let seconds = number(dictionary["gap_seconds"]) { gaps = WatchGaps(count: count, seconds: seconds) }
    }

    public var dictionary: [String: Any] {
        var result: [String: Any] = ["type": "status", "session_id": sessionID, "state": state.rawValue, "sample_count": sampleCount,
                                     "rate_hz": rateHz, "battery": battery, "queued": queued, "problem": problem]
        result["watch_wrist"] = wrist?.rawValue
        result["swings"] = swings?.times
        result["swings_until"] = swings?.until
        result["last_session"] = lastSession
        if !troubles.isEmpty { result["troubles"] = troubles.map(\.rawValue) }
        result["gap_count"] = gaps?.count
        result["gap_seconds"] = gaps?.seconds
        return result
    }
}

/// One block of a trial as the player on court needs it.
public struct BlockCue: Equatable, Sendable {
    public var id: String
    /// Counted from 1.
    public var number: Int
    public var total: Int
    /// "Cách cũ" or "Cách mới".
    public var title: String
    public var way: String
    public var strokes: Int
    public var isRunning: Bool

    public init(id: String, number: Int, total: Int, title: String, way: String, strokes: Int, isRunning: Bool) {
        self.id = id; self.number = number; self.total = total; self.title = title
        self.way = way; self.strokes = strokes; self.isRunning = isRunning
    }

    init?(dictionary: [String: Any]) {
        guard let id = dictionary["block_id"] as? String, let number = whole(dictionary["number"]), let total = whole(dictionary["total"]),
              let title = dictionary["title"] as? String, let way = dictionary["way"] as? String,
              let strokes = whole(dictionary["strokes"]), let isRunning = dictionary["running"] as? Bool else { return nil }
        self.init(id: id, number: number, total: total, title: title, way: way, strokes: strokes, isRunning: isRunning)
    }

    var dictionary: [String: Any] {
        ["block_id": id, "number": number, "total": total, "title": title, "way": way, "strokes": strokes, "running": isRunning]
    }
}

/// Everything the Watch should know about the iPhone. Sent whole at every change and every few seconds, the newest wins,
/// so a lost message repairs itself.
public struct PhoneState: Equatable, Sendable {
    /// `off`: this session is not filmed, and nobody misses the camera.
    public enum Camera: String, Sendable { case filming, paused, stopped, off }
    public enum Warning: Equatable, Sendable {
        case paused(String), stopped(String)
        /// No word for a while, which may only mean distance.
        case silent
    }

    /// The iPhone speaks every three seconds; a player at the far end of the court can be out of reach for a moment.
    public static let silentAfterSeconds = 30.0
    /// A phone put away while the player paused is suspended by the system, which is no fault.
    public static let pausedSilenceSeconds = 1800.0

    public var session: SessionInfo
    /// `false` only after the player pressed Stop on the iPhone.
    public var wantsRecording: Bool
    public var camera: Camera
    /// Why the camera is not filming, as part of a sentence. Empty while it films.
    public var reason: String
    /// The player paused the camera; everything else that pauses it is a fault.
    public var byPlayer: Bool
    /// The phone no longer stands where the lines were marked.
    public var moved: Bool
    /// The iPhone has this session from before. A Watch without it must not begin it a second time, on its own either.
    public var resume: Bool
    public var block: BlockCue?
    /// Somebody is watching the wrist on the iPhone, so the Watch sends a `LivePacket` this often. `nil`: nobody watches.
    public var live: LiveInterval?
    /// Unix time. A stored state can arrive hours later.
    public var sentAt: Double

    public init(session: SessionInfo, wantsRecording: Bool = true, camera: Camera = .filming, reason: String = "",
                byPlayer: Bool = false, moved: Bool = false, resume: Bool = false, block: BlockCue? = nil, live: LiveInterval? = nil,
                sentAt: Double = Date().timeIntervalSince1970) {
        self.session = session; self.wantsRecording = wantsRecording; self.camera = camera
        self.reason = reason; self.byPlayer = byPlayer; self.moved = moved; self.resume = resume
        self.block = block; self.live = live; self.sentAt = sentAt
    }

    init?(dictionary: [String: Any]) {
        guard let session = (dictionary["session"] as? [String: Any]).flatMap(SessionInfo.init(dictionary:)),
              let wants = dictionary["recording"] as? Bool, let camera = (dictionary["camera"] as? String).flatMap(Camera.init(rawValue:)),
              let sentAt = number(dictionary["sent_at"]) else { return nil }
        self.init(session: session, wantsRecording: wants, camera: camera, reason: dictionary["reason"] as? String ?? "",
                  byPlayer: dictionary["by_player"] as? Bool ?? false, moved: dictionary["moved"] as? Bool ?? false,
                  resume: dictionary["resume"] as? Bool ?? false,
                  block: (dictionary["block"] as? [String: Any]).flatMap(BlockCue.init(dictionary:)),
                  live: dictionary["live"] as? Bool == true ? LiveInterval(told: number(dictionary["live_every"])) : nil,
                  sentAt: sentAt)
    }

    var dictionary: [String: Any] {
        var result: [String: Any] = ["type": "phone", "session": session.dictionary, "recording": wantsRecording,
                                     "camera": camera.rawValue, "reason": reason, "sent_at": sentAt]
        result["block"] = block?.dictionary
        if byPlayer { result["by_player"] = true }
        if moved { result["moved"] = true }
        if resume { result["resume"] = true }
        if let live { result.merge(["live": true, "live_every": live.seconds]) { $1 } }
        return result
    }

    public var isPausedByPlayer: Bool { camera == .paused && byPlayer }
    /// How long the iPhone may say nothing before the Watch doubts that this still holds.
    public var trustedSeconds: Double { isPausedByPlayer ? Self.pausedSilenceSeconds : Self.silentAfterSeconds }

    /// What the Watch has to say about the camera while it records `sessionID`. `silence`: seconds since the last state.
    public func warning(sessionID: String, silence: Double) -> Warning? {
        guard session.sessionID == sessionID, wantsRecording else { return nil }
        switch camera {
        case .stopped: return .stopped(reason)
        case .paused where !byPlayer: return .paused(reason)
        case .paused, .filming: return silence > trustedSeconds ? .silent : nil
        case .off: return nil
        }
    }
}

/// The newest word of the iPhone. Messages overtake each other, and the system may deliver a stored one much later.
public struct PhoneMemory: Equatable, Sendable {
    public private(set) var state: PhoneState?
    /// Everything said up to here was before a Start that came after it.
    private var forgottenAt = -Double.infinity

    public init() {}

    /// `false` for a state older than what is known here.
    public mutating func hear(_ new: PhoneState) -> Bool {
        guard new.sentAt >= state?.sentAt ?? 0, new.sentAt > forgottenAt else { return false }
        state = new
        return true
    }

    /// A Start was sent after everything known here, so an older Stop for this session no longer counts, not even when it is told again.
    public mutating func forgetStop(of id: String) {
        guard let state, state.session.sessionID == id, !state.wantsRecording else { return }
        forgottenAt = state.sentAt
        self.state = nil
    }

    /// The player went on with a session on the Watch at `unix`. A Stop sent before that was for its earlier end, even when it comes later.
    public mutating func goOn(at unix: Double) { forgottenAt = max(forgottenAt, unix) }
}

/// The player pressed a block button on the Watch. Times are Unix time, which both devices share closely enough for a block.
/// It says everything since the start of the block, so the end alone is enough when the start got lost.
public struct BlockPress: Equatable, Sendable {
    public var sessionID: String
    public var blockID: String
    public var begin: Double
    /// `nil` while the block is being played.
    public var end: Double?

    public init(sessionID: String, blockID: String, begin: Double, end: Double? = nil) {
        self.sessionID = sessionID; self.blockID = blockID; self.begin = begin; self.end = end
    }

    init?(dictionary: [String: Any]) {
        guard let sessionID = dictionary["session_id"] as? String, let blockID = dictionary["block_id"] as? String,
              let begin = number(dictionary["begin"]) else { return nil }
        self.init(sessionID: sessionID, blockID: blockID, begin: begin, end: number(dictionary["end"]))
    }

    var dictionary: [String: Any] {
        var result: [String: Any] = ["type": "block", "session_id": sessionID, "block_id": blockID, "begin": begin]
        result["end"] = end
        return result
    }

    /// The iPhone shows that it has this press; until then the Watch keeps sending it.
    public func isSettled(by block: BlockCue?) -> Bool {
        guard let block, block.id == blockID else { return true }
        return end == nil && block.isRunning
    }
}

/// A button of the Watch for the camera of the iPhone. The answer only says whether the iPhone will do it; `PhoneState` says when it is done.
public struct PhoneRequest: Equatable, Sendable {
    /// `goOn` ends a pause of the player. `stop` ends the session on both devices, like Stop on the iPhone.
    public enum Action: String, Sendable { case goOn = "go_on", stop }

    public var sessionID: String
    public var action: Action

    public init(sessionID: String, action: Action) { self.sessionID = sessionID; self.action = action }

    init?(dictionary: [String: Any]) {
        guard let sessionID = dictionary["session_id"] as? String,
              let action = (dictionary["action"] as? String).flatMap(Action.init(rawValue:)) else { return nil }
        self.init(sessionID: sessionID, action: action)
    }

    var dictionary: [String: Any] { ["type": "request", "session_id": sessionID, "action": action.rawValue] }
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

/// Metadata of one `transferFile`. For the jolts, `count` is the number of swings and `crc32` the checksum of the file.
/// For a manifest, `index` is the number of chunks, `count` the number of samples
/// and `crc32` the checksum of the file. `session` lets the iPhone create a session that the Watch started alone.
public struct TransferMetadata: Equatable, Sendable {
    public enum Kind: String, Sendable { case chunk, jolts, manifest, log }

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

    public var item: TransferOutbox.Item {
        switch kind {
        case .chunk: return .chunk(index)
        case .jolts: return .jolts
        case .manifest: return .manifest
        case .log: return .log
        }
    }
}

extension RecentSwings {
    fileprivate init?(dictionary: [String: Any]) {
        guard let times = dictionary["swings"] as? [Any], let until = number(dictionary["swings_until"]) else { return nil }
        self.init(times.compactMap(number), until: until)
    }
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

private func whole(_ value: Any?) -> Int? { number(value).flatMap { Int(exactly: $0) } }
