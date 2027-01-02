import Foundation

/// The file `pages/tennis-dashboard.html` opens (SPEC section 7). `WebExportWriter` writes it session by session, so that
/// a long history never has to be in memory as a whole.
public struct WebExport: Decodable, Equatable, Sendable {
    public static let kind = "tennis-tracking-export"

    public var kind: String
    public var schema: Int
    public var exportedAt: String
    public var source: String
    public var synthetic: Bool
    /// Oldest first.
    public var sessions: [WebSession]
    /// Only when the file holds every session.
    public var answers: WebAnswers?

    enum CodingKeys: String, CodingKey { case kind, schema, exportedAt = "exported_at", source, synthetic, sessions, answers }
}

public final class WebExportWriter {
    private let handle: FileHandle
    private let encoder = JSONEncoder()
    private var isFirst = true
    private var isSynthetic = false

    /// Replaces a file that is already at `url`.
    public init(url: URL, source: String, date: Date = Date()) throws {
        try Data().write(to: url)
        handle = try FileHandle(forWritingTo: url)
        encoder.outputFormatting = [.sortedKeys, .withoutEscapingSlashes]
        try write("""
            {"kind":"\(WebExport.kind)","schema":\(TennisConfig.webSchema),"exported_at":"\(Timestamp.string(date))","source":"\(source)","sessions":[
            """)
    }

    /// Call in the order of play.
    public func append(_ session: WebSession) throws {
        let data = try encoder.encode(session)
        if !isFirst { try write(",\n") }
        try handle.write(contentsOf: data)
        isFirst = false
        if session.synthetic { isSynthetic = true }
    }

    /// Nothing can be added afterwards. A file that was never finished is not valid JSON.
    public func finish(answers: WebAnswers?) throws {
        try write("],\"synthetic\":\(isSynthetic),\"answers\":")
        if let answers { try handle.write(contentsOf: encoder.encode(answers)) } else { try write("null") }
        try write("}\n")
        try handle.close()
    }

    private func write(_ text: String) throws { try handle.write(contentsOf: Data(text.utf8)) }
}

// MARK: - One session

/// Times are seconds since the first Watch sample, or since Start for a session filmed without a Watch.
public struct WebSession: Codable, Equatable, Sendable {
    public var sessionID: String
    /// Random (`WebPlayer` of the app). `nil`: nobody knows whose session it is.
    public var playerID: String?
    public var startedAt: String
    public var drill: String?
    public var racketHand: Hand
    public var watchWrist: Hand
    public var watchModel: String?
    public var phoneModel: String?
    public var synthetic: Bool
    public var durationS: Double?
    public var gapS: Double?
    public var measuresSwing: Bool
    public var syncStatus: SyncStatus?
    public var strokes: [WebStroke]
    /// What the player said was no stroke. `nil`: from an app that did not say so yet.
    public var rejected: [WebRejection]?
    public var curveFromS: Double
    public var curveStepS: Double
    public var wristFromS: Double
    public var wristStepS: Double
    public var track: WebTrack?
    /// Empty when nobody noted them.
    public var devices: [WebDevice]
    public var heart: WebHeart?
    public var energyKcal: Int?
    /// On foot, as the Watch counts it; whole metres.
    public var distanceWatchM: Int?
    /// `nil` when they were not looked for, or their times cannot be told.
    public var plays: [WebPlay]?
    /// From the first Start to the last Stop of the camera, pauses included.
    public var filmS: Double?
    public var filmPausedS: Double?
    public var blocks: [WebBlock]

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id", playerID = "player_id", startedAt = "started_at", drill, racketHand = "racket_hand", watchWrist = "watch_wrist"
        case watchModel = "watch_model", phoneModel = "phone_model", synthetic, durationS = "duration_s", gapS = "gap_s"
        case measuresSwing = "measures_swing", syncStatus = "sync_status", strokes, rejected, curveFromS = "curve_from_s"
        case curveStepS = "curve_step_s", wristFromS = "wrist_from_s", wristStepS = "wrist_step_s", track
        case devices, heart, energyKcal = "energy_kcal", distanceWatchM = "distance_watch_m", plays, filmS = "film_s"
        case filmPausedS = "film_paused_s", blocks
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(sessionID, forKey: .sessionID)
        try box.encode(playerID, forKey: .playerID)
        try box.encode(startedAt, forKey: .startedAt)
        try box.encode(drill, forKey: .drill)
        try box.encode(racketHand, forKey: .racketHand)
        try box.encode(watchWrist, forKey: .watchWrist)
        try box.encode(watchModel, forKey: .watchModel)
        try box.encode(phoneModel, forKey: .phoneModel)
        try box.encode(synthetic, forKey: .synthetic)
        try box.encode(durationS, forKey: .durationS)
        try box.encode(gapS, forKey: .gapS)
        try box.encode(measuresSwing, forKey: .measuresSwing)
        try box.encode(syncStatus, forKey: .syncStatus)
        try box.encode(strokes, forKey: .strokes)
        try box.encode(rejected, forKey: .rejected)
        try box.encode(curveFromS, forKey: .curveFromS)
        try box.encode(curveStepS, forKey: .curveStepS)
        try box.encode(wristFromS, forKey: .wristFromS)
        try box.encode(wristStepS, forKey: .wristStepS)
        try box.encode(track, forKey: .track)
        try box.encode(devices, forKey: .devices)
        try box.encode(heart, forKey: .heart)
        try box.encode(energyKcal, forKey: .energyKcal)
        try box.encode(distanceWatchM, forKey: .distanceWatchM)
        try box.encode(plays, forKey: .plays)
        try box.encode(filmS, forKey: .filmS)
        try box.encode(filmPausedS, forKey: .filmPausedS)
        try box.encode(blocks, forKey: .blocks)
    }
}

public struct WebRejection: Codable, Equatable, Sendable {
    public var id: String
    public var t: Double

    public init(id: String, t: Double) { (self.id, self.t) = (id, t) }
}

public struct WebStroke: Codable, Equatable, Sendable {
    public var id: String
    public var t: Double
    public var kind: StrokeKind
    /// `nil`, like `confidence`, for a stroke the player added.
    public var modelKind: StrokeKind?
    public var confidence: Double?
    public var corrected: Bool
    public var marked: Bool
    public var outcome: ShotOutcome?
    /// See `ShotRow.filmed`.
    public var filmed: Bool?
    public var bpm: Int?
    public var swingDPS: Int?
    public var runMPS: Double?
    public var depthM: Double?
    /// Folded to one end of the court.
    public var x: Double?
    public var y: Double?
    /// Wrist speed in °/s every `TennisConfig.webCurveStepS`.
    public var curve: [Int?]?
    /// From `t` to the jolt; `nil` when there was none.
    public var snapS: Double?
    /// Packed by `WristPath`.
    public var wrist: String?
    public var heightDeg: Int?
    public var rollDeg: Int?
    /// See `WristRecord`.
    public var face: [Double]?
    public var top: [Double]?

    enum CodingKeys: String, CodingKey {
        case id, t, kind, modelKind = "model_kind", confidence, corrected, marked, outcome, filmed, bpm, swingDPS = "swing_dps"
        case runMPS = "run_mps", depthM = "depth_m", x, y, curve
        case snapS = "snap_s", wrist, heightDeg = "height_deg", rollDeg = "roll_deg", face, top
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(id, forKey: .id)
        try box.encode(t, forKey: .t)
        try box.encode(kind, forKey: .kind)
        try box.encode(modelKind, forKey: .modelKind)
        try box.encode(confidence, forKey: .confidence)
        try box.encode(corrected, forKey: .corrected)
        try box.encode(marked, forKey: .marked)
        try box.encode(outcome, forKey: .outcome)
        try box.encode(filmed, forKey: .filmed)
        try box.encode(bpm, forKey: .bpm)
        try box.encode(swingDPS, forKey: .swingDPS)
        try box.encode(runMPS, forKey: .runMPS)
        try box.encode(depthM, forKey: .depthM)
        try box.encode(x, forKey: .x)
        try box.encode(y, forKey: .y)
        try box.encode(curve, forKey: .curve)
        try box.encode(snapS, forKey: .snapS)
        try box.encode(wrist, forKey: .wrist)
        try box.encode(heightDeg, forKey: .heightDeg)
        try box.encode(rollDeg, forKey: .rollDeg)
        try box.encode(face, forKey: .face)
        try box.encode(top, forKey: .top)
    }
}

/// A `DeviceInfo` without its id.
public struct WebDevice: Codable, Equatable, Sendable {
    public var kind: DeviceInfo.Kind
    public var maker: String?
    public var model: String?
    public var os: String?
    public var placement: DeviceInfo.Placement
    public var axes: DeviceInfo.Axes?
    public var note: String?
    public var channels: [DeviceChannel]

    public init(_ device: DeviceInfo) {
        kind = device.kind; maker = device.maker; model = device.model; os = device.os
        placement = device.placement; axes = device.axes; note = device.note; channels = device.channels
    }

    enum CodingKeys: String, CodingKey { case kind, maker, model, os, placement, axes, note, channels }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(kind, forKey: .kind)
        try box.encode(maker, forKey: .maker)
        try box.encode(model, forKey: .model)
        try box.encode(os, forKey: .os)
        try box.encode(placement, forKey: .placement)
        try box.encode(axes, forKey: .axes)
        try box.encode(note, forKey: .note)
        try box.encode(channels, forKey: .channels)
    }
}

public struct WebHeart: Codable, Equatable, Sendable {
    public var t: [Double]
    public var bpm: [Int]
}

public struct WebPlay: Codable, Equatable, Sendable {
    public var startS: Double
    public var endS: Double
    public var sure: Bool

    enum CodingKeys: String, CodingKey { case startS = "start_s", endS = "end_s", sure }
}

/// The smoothed path on the real court, not folded.
public struct WebTrack: Codable, Equatable, Sendable {
    public var stepS: Double
    public var fromS: Double
    public var x: [Double?]
    public var y: [Double?]

    public init(stepS: Double, fromS: Double, x: [Double?], y: [Double?]) { (self.stepS, self.fromS, self.x, self.y) = (stepS, fromS, x, y) }

    enum CodingKeys: String, CodingKey { case stepS = "step_s", fromS = "from_s", x, y }
}

public struct WebBlock: Codable, Equatable, Sendable {
    public var blockID: String
    public var trialID: String?
    public var drill: String?
    public var arm: String?
    public var startS: Double?
    public var endS: Double?

    enum CodingKeys: String, CodingKey { case blockID = "block_id", trialID = "trial_id", drill, arm, startS = "start_s", endS = "end_s" }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(blockID, forKey: .blockID)
        try box.encode(trialID, forKey: .trialID)
        try box.encode(drill, forKey: .drill)
        try box.encode(arm, forKey: .arm)
        try box.encode(startS, forKey: .startS)
        try box.encode(endS, forKey: .endS)
    }
}

// MARK: - Answers over the whole history

public struct WebAnswers: Codable, Equatable, Sendable {
    public var miss: WebMiss
    public var fatigue: WebFatigue
    public var trials: [WebTrial]
    /// The highest heart rate the zones are counted with; `nil` when the player has not given one.
    public var hrMaxBpm: Int?

    public init(miss: WebMiss, fatigue: WebFatigue, trials: [WebTrial], hrMaxBpm: Int? = nil) {
        self.miss = miss; self.fatigue = fatigue; self.trials = trials; self.hrMaxBpm = hrMaxBpm
    }

    enum CodingKeys: String, CodingKey { case miss, fatigue, trials, hrMaxBpm = "hr_max_bpm" }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(miss, forKey: .miss)
        try box.encode(fatigue, forKey: .fatigue)
        try box.encode(trials, forKey: .trials)
        try box.encode(hrMaxBpm, forKey: .hrMaxBpm)
    }
}

public struct WebMiss: Codable, Equatable, Sendable {
    public var verdict: MissVerdict
    public var n: Int
    public var available: Int
    public var nextLook: Int?
    public var withoutPosition: Int
    public var unfinished: Int
    public var runningCount: Int
    public var standingCount: Int
    public var coefficient: Double?
    public var ciLow: Double?
    public var ciHigh: Double?
    public var runningRate: Double?
    public var standingRate: Double?
    public var saved: Double?
    public var unverifiedSessions: Int

    public init(_ report: MissReport, unverified: Int) {
        verdict = report.verdict; n = report.n; available = report.available; nextLook = report.nextLook
        withoutPosition = report.withoutPosition; unfinished = report.unfinished
        runningCount = report.runningCount; standingCount = report.standingCount
        coefficient = report.coefficient; ciLow = report.ciLow; ciHigh = report.ciHigh
        runningRate = report.runningRate; standingRate = report.standingRate; saved = report.saved
        unverifiedSessions = unverified
    }

    enum CodingKeys: String, CodingKey {
        case verdict, n, available, nextLook = "next_look", withoutPosition = "without_position", unfinished, coefficient
        case runningCount = "running_count", standingCount = "standing_count"
        case ciLow = "ci_low", ciHigh = "ci_high", runningRate = "running_rate", standingRate = "standing_rate", saved
        case unverifiedSessions = "unverified_sessions"
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(verdict, forKey: .verdict)
        try box.encode(n, forKey: .n)
        try box.encode(available, forKey: .available)
        try box.encode(nextLook, forKey: .nextLook)
        try box.encode(withoutPosition, forKey: .withoutPosition)
        try box.encode(unfinished, forKey: .unfinished)
        try box.encode(runningCount, forKey: .runningCount)
        try box.encode(standingCount, forKey: .standingCount)
        try box.encode(coefficient, forKey: .coefficient)
        try box.encode(ciLow, forKey: .ciLow)
        try box.encode(ciHigh, forKey: .ciHigh)
        try box.encode(runningRate, forKey: .runningRate)
        try box.encode(standingRate, forKey: .standingRate)
        try box.encode(saved, forKey: .saved)
        try box.encode(unverifiedSessions, forKey: .unverifiedSessions)
    }
}

public struct WebFatigue: Codable, Equatable, Sendable {
    public var verdict: MissVerdict
    public var n: Int
    public var sessions: Int
    public var drill: String?
    public var available: Int
    public var nextLook: Int?
    public var unfinished: Int
    public var coefficient: Double?
    public var ciLow: Double?
    public var ciHigh: Double?
    public var unverifiedSessions: Int

    public init(_ report: FatigueReport, unverified: Int) {
        verdict = report.verdict; n = report.n; sessions = report.sessions; drill = report.drill
        available = report.available; nextLook = report.nextLook; unfinished = report.unfinished
        coefficient = report.coefficient; ciLow = report.ciLow; ciHigh = report.ciHigh
        unverifiedSessions = unverified
    }

    enum CodingKeys: String, CodingKey {
        case verdict, n, sessions, drill, available, nextLook = "next_look", unfinished, coefficient
        case ciLow = "ci_low", ciHigh = "ci_high", unverifiedSessions = "unverified_sessions"
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(verdict, forKey: .verdict)
        try box.encode(n, forKey: .n)
        try box.encode(sessions, forKey: .sessions)
        try box.encode(drill, forKey: .drill)
        try box.encode(available, forKey: .available)
        try box.encode(nextLook, forKey: .nextLook)
        try box.encode(unfinished, forKey: .unfinished)
        try box.encode(coefficient, forKey: .coefficient)
        try box.encode(ciLow, forKey: .ciLow)
        try box.encode(ciHigh, forKey: .ciHigh)
        try box.encode(unverifiedSessions, forKey: .unverifiedSessions)
    }
}

public struct WebTrial: Codable, Equatable, Sendable {
    public var trialID: String
    public var title: String?
    public var verdict: TrialVerdict
    public var blocksDone: Int
    public var blocksPlanned: Int
    public var diff: Double?
    public var p: Double?

    /// `report` is `nil` until every planned block is finished.
    public init(trialID: String, title: String?, blocksDone: Int, blocksPlanned: Int, report: TrialReport?) {
        self.trialID = trialID; self.title = title
        self.blocksDone = blocksDone; self.blocksPlanned = blocksPlanned
        verdict = report?.verdict ?? .notEnough
        diff = report?.diff
        p = report?.p
    }

    enum CodingKeys: String, CodingKey {
        case trialID = "trial_id", title, verdict, blocksDone = "blocks_done", blocksPlanned = "blocks_planned", diff, p
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(trialID, forKey: .trialID)
        try box.encode(title, forKey: .title)
        try box.encode(verdict, forKey: .verdict)
        try box.encode(blocksDone, forKey: .blocksDone)
        try box.encode(blocksPlanned, forKey: .blocksPlanned)
        try box.encode(diff, forKey: .diff)
        try box.encode(p, forKey: .p)
    }
}
