import Foundation

public enum StrokeKind: String, Codable, Sendable, CaseIterable {
    case forehand, backhand
    case forehandVolley = "forehand_volley"
    case backhandVolley = "backhand_volley"
    case overhead, none, unknown
}

public enum ShotOutcome: String, Codable, Sendable, CaseIterable {
    case `in`, net, out, unsure

    /// `nil` for `unsure`: the shot has no usable result.
    public var isMiss: Bool? {
        switch self {
        case .in: return false
        case .net, .out: return true
        case .unsure: return nil
        }
    }
}

public enum Hand: String, Codable, Sendable, CaseIterable { case right, left }

public enum Movement: String, Codable, Sendable { case standing, between, running }

/// JSON form: `[x, y, z]`.
public struct Vec3: Equatable, Sendable, Codable {
    public var x: Float
    public var y: Float
    public var z: Float

    public init(x: Float, y: Float, z: Float) { self.x = x; self.y = y; self.z = z }
    public static let zero = Vec3(x: 0, y: 0, z: 0)

    public var norm: Double {
        let (a, b, c) = (Double(x), Double(y), Double(z))
        return (a * a + b * b + c * c).squareRoot()
    }

    public init(from decoder: Decoder) throws {
        var box = try decoder.unkeyedContainer()
        self.init(x: try box.decode(Float.self), y: try box.decode(Float.self), z: try box.decode(Float.self))
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.unkeyedContainer()
        try box.encode(x); try box.encode(y); try box.encode(z)
    }
}

/// JSON form: `[x, y]`.
public struct Point2: Equatable, Sendable, Codable {
    public var x: Double
    public var y: Double

    public init(x: Double, y: Double) { self.x = x; self.y = y }

    public func distance(to other: Point2) -> Double {
        ((x - other.x) * (x - other.x) + (y - other.y) * (y - other.y)).squareRoot()
    }

    public init(from decoder: Decoder) throws {
        var box = try decoder.unkeyedContainer()
        self.init(x: try box.decode(Double.self), y: try box.decode(Double.self))
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.unkeyedContainer()
        try box.encode(x); try box.encode(y)
    }
}

public struct MotionSample: Codable, Equatable, Sendable {
    public static let gapFlag: UInt32 = 1
    public static let gyroLimitFlag: UInt32 = 2

    /// Seconds on the `CMDeviceMotion.timestamp` clock.
    public var t: Double
    public var seq: UInt32
    public var flags: UInt32
    /// Acceleration without gravity, g.
    public var acc: Vec3
    /// Rotation rate, rad/s.
    public var gyro: Vec3
    /// Gravity, g.
    public var gravity: Vec3
    /// Quaternion x, y, z with the sign chosen so that w ≥ 0.
    public var quat: Vec3

    public init(t: Double, seq: UInt32, flags: UInt32 = 0, acc: Vec3, gyro: Vec3, gravity: Vec3, quat: Vec3) {
        self.t = t; self.seq = seq; self.flags = flags
        self.acc = acc; self.gyro = gyro; self.gravity = gravity; self.quat = quat
    }

    public var gyroDPS: Double { gyro.norm * 180 / .pi }
    public var quatW: Double { max(0, 1 - quat.norm * quat.norm).squareRoot() }
}

// MARK: - session.json

public struct SessionInfo: Codable, Equatable, Sendable, Identifiable {
    public var schema: Int
    /// Lowercase UUID; also the folder name.
    public var sessionID: String
    public var playerID: String
    public var racketHand: Hand
    public var watchWrist: Hand
    /// ISO 8601, UTC. Use `startedDate` to read it as a date.
    public var startedAt: String
    public var watchModel: String?
    public var phoneModel: String?
    public var drill: String?

    public var id: String { sessionID }
    public var startedDate: Date? { Timestamp.date(startedAt) }

    public init(sessionID: String = SessionInfo.newID(), playerID: String, racketHand: Hand, watchWrist: Hand,
                startedAt: String = Timestamp.string(Date()), watchModel: String? = nil, phoneModel: String? = nil,
                drill: String? = nil) {
        self.schema = TennisConfig.schema
        self.sessionID = sessionID; self.playerID = playerID
        self.racketHand = racketHand; self.watchWrist = watchWrist
        self.startedAt = startedAt
        self.watchModel = watchModel; self.phoneModel = phoneModel; self.drill = drill
    }

    /// `false` when the Watch is on the other wrist: its rotation is then not the swing, so no swing speed is shown.
    public var measuresSwing: Bool { racketHand == watchWrist }

    public static func newID() -> String { UUID().uuidString.lowercased() }

    enum CodingKeys: String, CodingKey {
        case schema
        case sessionID = "session_id", playerID = "player_id", racketHand = "racket_hand", watchWrist = "watch_wrist"
        case startedAt = "started_at", watchModel = "watch_model", phoneModel = "phone_model", drill
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(schema, forKey: .schema)
        try box.encode(sessionID, forKey: .sessionID)
        try box.encode(playerID, forKey: .playerID)
        try box.encode(racketHand, forKey: .racketHand)
        try box.encode(watchWrist, forKey: .watchWrist)
        try box.encode(startedAt, forKey: .startedAt)
        try box.encode(watchModel, forKey: .watchModel)
        try box.encode(phoneModel, forKey: .phoneModel)
        try box.encode(drill, forKey: .drill)
    }
}

public enum Timestamp {
    public static func string(_ date: Date) -> String {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime]
        return formatter.string(from: date)
    }

    public static func date(_ text: String) -> Date? {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime]
        if let date = formatter.date(from: text) { return date }
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter.date(from: text)
    }
}

// MARK: - motion/manifest.json

public struct MotionGap: Codable, Equatable, Sendable {
    /// `seq` of the last sample before the gap.
    public var afterSeq: UInt32
    public var seconds: Double

    public init(afterSeq: UInt32, seconds: Double) { self.afterSeq = afterSeq; self.seconds = seconds }

    enum CodingKeys: String, CodingKey { case afterSeq = "after_seq", seconds }
}

public struct MotionChunkInfo: Codable, Equatable, Sendable {
    public var index: Int
    public var count: Int
    /// CRC-32 of the samples only, the same value as in the chunk header.
    public var crc32: UInt32
    /// Size of the whole file, header included.
    public var bytes: Int

    public init(index: Int, count: Int, crc32: UInt32, bytes: Int) {
        self.index = index; self.count = count; self.crc32 = crc32; self.bytes = bytes
    }
}

public struct MotionManifest: Codable, Equatable, Sendable {
    public var sessionID: String
    /// Rate asked of the sensor; the measured one is `measuredRate`.
    public var sampleRate: Double
    public var sampleCount: Int
    public var firstT: Double
    public var lastT: Double
    public var gaps: [MotionGap]
    public var marks: [Double]
    public var chunks: [MotionChunkInfo]
    /// Unix time minus the sensor clock at the start; missing in recordings of older versions.
    public var clockOffset: Double?

    public init(sessionID: String, sampleRate: Double, sampleCount: Int, firstT: Double, lastT: Double,
                gaps: [MotionGap], marks: [Double], chunks: [MotionChunkInfo], clockOffset: Double? = nil) {
        self.sessionID = sessionID; self.sampleRate = sampleRate; self.sampleCount = sampleCount
        self.firstT = firstT; self.lastT = lastT; self.gaps = gaps; self.marks = marks; self.chunks = chunks
        self.clockOffset = clockOffset
    }

    public var measuredRate: Double? {
        sampleCount > 1 && lastT > firstT ? Double(sampleCount - 1) / (lastT - firstT) : nil
    }

    /// Samples received over samples expected at `sampleRate` (feature W2 asks for ≥ 0.99).
    public var completeness: Double? {
        guard let rate = measuredRate, sampleRate > 0 else { return nil }
        return min(1, rate / sampleRate)
    }

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id", sampleRate = "sample_rate", sampleCount = "sample_count"
        case firstT = "first_t", lastT = "last_t", gaps, marks, chunks, clockOffset = "clock_offset"
    }
}

// MARK: - calibration.json, sync.json

public struct CalibrationPoint: Codable, Equatable, Sendable {
    /// A name from `Court.points`.
    public var name: String
    public var px: Double
    public var py: Double

    public init(name: String, px: Double, py: Double) { self.name = name; self.px = px; self.py = py }
}

public struct CalibrationRecord: Codable, Equatable, Sendable {
    /// Video seconds from which this calibration applies.
    public var validFrom: Double
    public var imageWidth: Double
    public var imageHeight: Double
    public var points: [CalibrationPoint]
    /// Image → court, nine numbers row by row.
    public var homography: [Double]
    public var rmsM: Double

    public init(validFrom: Double, imageWidth: Double, imageHeight: Double, points: [CalibrationPoint],
                homography: [Double], rmsM: Double) {
        self.validFrom = validFrom; self.imageWidth = imageWidth; self.imageHeight = imageHeight
        self.points = points; self.homography = homography; self.rmsM = rmsM
    }

    enum CodingKeys: String, CodingKey {
        case validFrom = "valid_from", imageWidth = "image_width", imageHeight = "image_height"
        case points, homography, rmsM = "rms_m"
    }
}

public enum SyncStatus: String, Codable, Sendable { case ok, unverified, failed }
public enum SyncAnchorUse: String, Codable, Sendable { case fit, check }

public struct SyncAnchor: Codable, Equatable, Sendable {
    public var tWatch: Double
    public var tVideo: Double
    public var use: SyncAnchorUse

    public init(tWatch: Double, tVideo: Double, use: SyncAnchorUse) {
        self.tWatch = tWatch; self.tVideo = tVideo; self.use = use
    }

    enum CodingKeys: String, CodingKey { case tWatch = "t_watch", tVideo = "t_video", use }
}

public struct SyncRecord: Codable, Equatable, Sendable {
    /// `t_video = a · t_watch + b`. Meaningless when `status` is `failed`.
    public var a: Double
    public var b: Double
    public var status: SyncStatus
    public var holdoutErrorS: Double?
    public var anchors: [SyncAnchor]
    /// Median offset left over when strokes are matched after the clap fit; `nil` when not checked.
    public var strokeOffsetS: Double?

    public init(a: Double, b: Double, status: SyncStatus, holdoutErrorS: Double? = nil, anchors: [SyncAnchor] = [],
                strokeOffsetS: Double? = nil) {
        self.a = a; self.b = b; self.status = status
        self.holdoutErrorS = holdoutErrorS; self.anchors = anchors; self.strokeOffsetS = strokeOffsetS
    }

    public func toVideo(_ tWatch: Double) -> Double { a * tWatch + b }
    public func toWatch(_ tVideo: Double) -> Double { (tVideo - b) / a }

    enum CodingKeys: String, CodingKey {
        case a, b, status, holdoutErrorS = "holdout_error_s", anchors, strokeOffsetS = "stroke_offset_s"
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(a, forKey: .a)
        try box.encode(b, forKey: .b)
        try box.encode(status, forKey: .status)
        try box.encode(holdoutErrorS, forKey: .holdoutErrorS)
        try box.encode(anchors, forKey: .anchors)
        try box.encode(strokeOffsetS, forKey: .strokeOffsetS)
    }
}

// MARK: - strokes.json, labels.json, outcomes.json

public struct StrokeEvent: Codable, Equatable, Sendable, Identifiable {
    public var eventID: String
    public var tWatch: Double
    /// `nil` while the two clocks are not matched.
    public var tVideo: Double?
    public var peakDPS: Double
    public var kind: StrokeKind
    public var confidence: Double

    public var id: String { eventID }

    public init(eventID: String, tWatch: Double, tVideo: Double?, peakDPS: Double, kind: StrokeKind, confidence: Double) {
        self.eventID = eventID; self.tWatch = tWatch; self.tVideo = tVideo
        self.peakDPS = peakDPS; self.kind = kind; self.confidence = confidence
    }

    enum CodingKeys: String, CodingKey {
        case eventID = "event_id", tWatch = "t_watch", tVideo = "t_video", peakDPS = "peak_dps", kind, confidence
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(eventID, forKey: .eventID)
        try box.encode(tWatch, forKey: .tWatch)
        try box.encode(tVideo, forKey: .tVideo)
        try box.encode(peakDPS, forKey: .peakDPS)
        try box.encode(kind, forKey: .kind)
        try box.encode(confidence, forKey: .confidence)
    }
}

public struct StrokeFile: Codable, Equatable, Sendable {
    public var modelVersion: String
    /// Constants the run used, by name; when they change the app names the strokes again.
    public var config: [String: Double]
    public var strokes: [StrokeEvent]

    public init(modelVersion: String, config: [String: Double] = StrokeFile.currentConfig, strokes: [StrokeEvent]) {
        self.modelVersion = modelVersion; self.config = config; self.strokes = strokes
    }

    public static let currentConfig: [String: Double] = [
        "stroke_min_dps": TennisConfig.strokeThresholdDPS,
        "stroke_min_separation": TennisConfig.strokeMinDistance,
        "min_confidence": TennisConfig.minConfidence,
        "min_confidence_volley": TennisConfig.minConfidenceVolley,
        "scan_threshold": TennisConfig.scanThreshold
    ]

    enum CodingKeys: String, CodingKey { case modelVersion = "model_version", config, strokes }
}

public struct StrokeLabel: Codable, Equatable, Sendable, Identifiable {
    public var eventID: String
    public var tWatch: Double
    public var kind: StrokeKind
    public var deleted: Bool
    public var author: String
    /// Seconds since 1970.
    public var updatedAt: Double

    public var id: String { eventID }

    public init(eventID: String, tWatch: Double, kind: StrokeKind, deleted: Bool = false, author: String,
                updatedAt: Double = Date().timeIntervalSince1970) {
        self.eventID = eventID; self.tWatch = tWatch; self.kind = kind
        self.deleted = deleted; self.author = author; self.updatedAt = updatedAt
    }

    enum CodingKeys: String, CodingKey {
        case eventID = "event_id", tWatch = "t_watch", kind, deleted, author, updatedAt = "updated_at"
    }
}

public struct OutcomeRecord: Codable, Equatable, Sendable, Identifiable {
    public var eventID: String
    /// Finds the stroke again after `strokes.json` was made anew; `nil` in files written before the field existed.
    public var tWatch: Double?
    public var outcome: ShotOutcome
    /// Seconds since 1970.
    public var updatedAt: Double

    public var id: String { eventID }

    public init(eventID: String, tWatch: Double?, outcome: ShotOutcome, updatedAt: Double = Date().timeIntervalSince1970) {
        self.eventID = eventID; self.tWatch = tWatch; self.outcome = outcome; self.updatedAt = updatedAt
    }

    enum CodingKeys: String, CodingKey { case eventID = "event_id", tWatch = "t_watch", outcome, updatedAt = "updated_at" }
}

// MARK: - positions.json, blocks.json

public struct PositionRecord: Codable, Equatable, Sendable {
    public var tVideo: Double
    public var x: Double?
    public var y: Double?
    public var seen: Bool

    public init(tVideo: Double, point: Point2?) {
        self.tVideo = tVideo; self.x = point?.x; self.y = point?.y; self.seen = point != nil
    }

    public var point: Point2? {
        guard seen, let x, let y else { return nil }
        return Point2(x: x, y: y)
    }

    enum CodingKeys: String, CodingKey { case tVideo = "t_video", x, y, seen }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(tVideo, forKey: .tVideo)
        try box.encode(x, forKey: .x)
        try box.encode(y, forKey: .y)
        try box.encode(seen, forKey: .seen)
    }
}

public struct BlockRecord: Codable, Equatable, Sendable, Identifiable {
    public var blockID: String
    /// `nil` outside a trial.
    public var trialID: String?
    public var startT: Double
    public var endT: Double
    public var drill: String
    /// `"old"`, `"new"`, or `nil` outside a trial.
    public var arm: String?
    public var plannedStrokes: Int
    /// Blocks drawn for the whole trial; `nil` outside a trial.
    public var plannedBlocks: Int?

    public var id: String { blockID }

    public init(blockID: String, trialID: String?, startT: Double, endT: Double, drill: String, arm: String?,
                plannedStrokes: Int, plannedBlocks: Int?) {
        self.blockID = blockID; self.trialID = trialID; self.plannedBlocks = plannedBlocks
        self.startT = startT; self.endT = endT
        self.drill = drill; self.arm = arm; self.plannedStrokes = plannedStrokes
    }

    enum CodingKeys: String, CodingKey {
        case blockID = "block_id", trialID = "trial_id", startT = "start_t", endT = "end_t", drill, arm
        case plannedStrokes = "planned_strokes", plannedBlocks = "planned_blocks"
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(blockID, forKey: .blockID)
        try box.encode(trialID, forKey: .trialID)
        try box.encode(startT, forKey: .startT)
        try box.encode(endT, forKey: .endT)
        try box.encode(drill, forKey: .drill)
        try box.encode(arm, forKey: .arm)
        try box.encode(plannedStrokes, forKey: .plannedStrokes)
        try box.encode(plannedBlocks, forKey: .plannedBlocks)
    }
}

// MARK: - Analysis results

public struct ShotRow: Codable, Equatable, Sendable, Identifiable {
    public var eventID: String
    public var sessionID: String
    public var kind: StrokeKind
    public var swingDPS: Double
    public var runMPS: Double?
    public var depthM: Double?
    /// Minutes since the start of the session.
    public var minute: Double
    /// `nil` when nobody has recorded a result.
    public var outcome: ShotOutcome?
    /// When the result was entered, Unix seconds.
    public var recordedAt: Double?

    public var id: String { sessionID + "/" + eventID }

    public init(eventID: String, sessionID: String, kind: StrokeKind, swingDPS: Double, runMPS: Double?, depthM: Double?,
                minute: Double, outcome: ShotOutcome?, recordedAt: Double? = nil) {
        self.recordedAt = recordedAt
        self.eventID = eventID; self.sessionID = sessionID; self.kind = kind; self.swingDPS = swingDPS
        self.runMPS = runMPS; self.depthM = depthM; self.minute = minute; self.outcome = outcome
    }

    enum CodingKeys: String, CodingKey {
        case eventID = "event_id", sessionID = "session_id", kind, swingDPS = "swing_dps"
        case runMPS = "run_mps", depthM = "depth_m", minute, outcome, recordedAt = "recorded_at"
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(eventID, forKey: .eventID)
        try box.encode(sessionID, forKey: .sessionID)
        try box.encode(kind, forKey: .kind)
        try box.encode(swingDPS, forKey: .swingDPS)
        try box.encode(runMPS, forKey: .runMPS)
        try box.encode(depthM, forKey: .depthM)
        try box.encode(minute, forKey: .minute)
        try box.encode(outcome, forKey: .outcome)
        try box.encode(recordedAt, forKey: .recordedAt)
    }
}

public enum MissVerdict: String, Codable, Sendable {
    case tooManyUnsure = "too_many_unsure"
    case notEnough = "not_enough"
    case moreMisses = "more_misses"
    case fewerMisses = "fewer_misses"
    case noDifferenceSeen = "no_difference_seen"
}

/// BQ4 and BQ8. The estimates are `nil` when the verdict is `tooManyUnsure` or `notEnough`; the counts never are.
public struct MissReport: Codable, Equatable, Sendable {
    public var verdict: MissVerdict
    /// Forehands used: known result, clearly running or standing, position known, session with both groups.
    public var n: Int
    public var runningCount: Int
    public var standingCount: Int
    /// Sessions used, and sessions left out because they hold only running or only standing forehands.
    public var sessions: Int
    public var droppedSessions: Int
    /// Forehands marked `unsure`, and forehands with any result recorded.
    public var unsureCount: Int
    public var recordedCount: Int
    /// Log odds ratio of a miss, running against standing.
    public var coefficient: Double?
    /// Profile-likelihood interval at the level of one look. With a `coefficient`, a `nil` end means unbounded on that side.
    public var ciLow: Double?
    public var ciHigh: Double?
    /// Only with `moreMisses` and `fewerMisses`.
    public var runningRate: Double?
    public var standingRate: Double?
    /// BQ8: misses that would not have happened standing. Only with `moreMisses`.
    public var saved: Double?
    /// Usable forehands so far; `n` counts those of the last milestone only. `nextLook`: when the answer is computed again.
    public var available: Int
    public var nextLook: Int?
    /// Forehands with a clear result that had no position in the video.
    public var withoutPosition: Int
    /// Forehands that wait because fewer than 80% of the usable ones in their session have a result.
    public var unfinished: Int

    public init(verdict: MissVerdict, n: Int, runningCount: Int, standingCount: Int, sessions: Int, droppedSessions: Int,
                unsureCount: Int, recordedCount: Int, coefficient: Double? = nil, ciLow: Double? = nil, ciHigh: Double? = nil,
                runningRate: Double? = nil, standingRate: Double? = nil, saved: Double? = nil,
                available: Int = 0, nextLook: Int? = nil, withoutPosition: Int = 0, unfinished: Int = 0) {
        self.unfinished = unfinished
        self.available = available; self.nextLook = nextLook; self.withoutPosition = withoutPosition
        self.verdict = verdict; self.n = n; self.runningCount = runningCount; self.standingCount = standingCount
        self.sessions = sessions; self.droppedSessions = droppedSessions
        self.unsureCount = unsureCount; self.recordedCount = recordedCount
        self.coefficient = coefficient; self.ciLow = ciLow; self.ciHigh = ciHigh
        self.runningRate = runningRate; self.standingRate = standingRate; self.saved = saved
    }

    enum CodingKeys: String, CodingKey {
        case verdict, n, runningCount = "running_count", standingCount = "standing_count"
        case sessions, droppedSessions = "dropped_sessions"
        case unsureCount = "unsure_count", recordedCount = "recorded_count"
        case coefficient, ciLow = "ci_low", ciHigh = "ci_high"
        case runningRate = "running_rate", standingRate = "standing_rate", saved
        case available, nextLook = "next_look", withoutPosition = "without_position", unfinished
    }
}

/// BQ5: does the forehand get worse as a session goes on?
public struct FatigueReport: Codable, Equatable, Sendable {
    /// `tooManyUnsure` and `notEnough` are the reason why there is no answer.
    public var verdict: MissVerdict
    /// The drill the sessions share; `nil` when none was given.
    public var drill: String?
    /// Forehands used, and the sessions they come from.
    public var n: Int
    public var sessions: Int
    /// Log odds ratio of a miss for one standard deviation of time.
    public var coefficient: Double?
    /// As in `MissReport`: with a `coefficient`, a `nil` end means unbounded on that side.
    public var ciLow: Double?
    public var ciHigh: Double?
    /// As in `MissReport`.
    public var available: Int
    public var nextLook: Int?
    public var unfinished: Int

    public init(verdict: MissVerdict, drill: String? = nil, n: Int, sessions: Int, coefficient: Double? = nil,
                ciLow: Double? = nil, ciHigh: Double? = nil, available: Int = 0, nextLook: Int? = nil,
                unfinished: Int = 0) {
        self.unfinished = unfinished
        self.available = available; self.nextLook = nextLook
        self.verdict = verdict; self.drill = drill; self.n = n; self.sessions = sessions
        self.coefficient = coefficient; self.ciLow = ciLow; self.ciHigh = ciHigh
    }

    enum CodingKeys: String, CodingKey { case verdict, drill, n, sessions, coefficient, ciLow = "ci_low", ciHigh = "ci_high", available, nextLook = "next_look", unfinished }
}

/// What the trial helper needs of one session.
public struct TrialSession: Sendable {
    public var info: SessionInfo
    public var blocks: [BlockRecord]
    /// The strokes behind `rows`, hand-made ones included: they hold the video times.
    public var strokes: [StrokeEvent]
    public var rows: [ShotRow]

    public init(info: SessionInfo, blocks: [BlockRecord], strokes: [StrokeEvent], rows: [ShotRow]) {
        self.info = info; self.blocks = blocks; self.strokes = strokes; self.rows = rows
    }
}

/// How far one trial has come. Until `isComplete`, only the counts may be shown.
public struct TrialTally: Equatable, Sendable, Identifiable {
    public var trialID: String
    public var plannedBlocks: Int
    public var playedBlocks: Int
    /// Every stroke has a result and at least one of them is clear. In the order of play.
    public var finished: [TrialBlock]
    /// Strokes of played blocks still without a result, by session.
    public var unrecorded: [String: Int]

    public var id: String { trialID }
    public var isComplete: Bool { plannedBlocks > 0 && finished.count >= plannedBlocks }

    public init(trialID: String, plannedBlocks: Int, playedBlocks: Int, finished: [TrialBlock], unrecorded: [String: Int]) {
        self.trialID = trialID; self.plannedBlocks = plannedBlocks; self.playedBlocks = playedBlocks
        self.finished = finished; self.unrecorded = unrecorded
    }
}

public struct TrialBlock: Codable, Equatable, Sendable {
    /// `"old"` or `"new"`.
    public var arm: String
    public var `in`: Int
    public var total: Int

    public init(arm: String, in inCount: Int, total: Int) { self.arm = arm; self.in = inCount; self.total = total }
}

public enum TrialVerdict: String, Codable, Sendable { case notEnough = "not_enough", works, worse, unclear }

/// BQ7. `diff` (new − old, mean share of balls in per block) and `p` are `nil` with `notEnough`.
public struct TrialReport: Codable, Equatable, Sendable {
    public var verdict: TrialVerdict
    public var oldBlocks: Int
    public var newBlocks: Int
    /// Balls hit in the blocks of each arm.
    public var oldStrokes: Int
    public var newStrokes: Int
    public var diff: Double?
    public var p: Double?

    public init(verdict: TrialVerdict, oldBlocks: Int, newBlocks: Int, oldStrokes: Int, newStrokes: Int,
                diff: Double? = nil, p: Double? = nil) {
        self.verdict = verdict; self.oldBlocks = oldBlocks; self.newBlocks = newBlocks
        self.oldStrokes = oldStrokes; self.newStrokes = newStrokes; self.diff = diff; self.p = p
    }

    enum CodingKeys: String, CodingKey {
        case verdict, oldBlocks = "old_blocks", newBlocks = "new_blocks"
        case oldStrokes = "old_strokes", newStrokes = "new_strokes", diff, p
    }
}

/// BQ3: median swing speed and the middle half of the strokes.
public struct SwingSpread: Codable, Equatable, Sendable {
    public var n: Int
    public var median: Double
    public var q1: Double
    public var q3: Double
    public var iqr: Double { q3 - q1 }

    public init(n: Int, median: Double, q1: Double, q3: Double) {
        self.n = n; self.median = median; self.q1 = q1; self.q3 = q3
    }
}

public enum UnusualVerdict: String, Codable, Sendable { case notEnough = "not_enough", usual, high, low }
