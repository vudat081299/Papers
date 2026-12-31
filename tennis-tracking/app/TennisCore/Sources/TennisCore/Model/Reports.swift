import Foundation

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
    /// Whether it is in the film, also when the film was deleted since. `nil`: nobody knows.
    public var filmed: Bool?

    /// It has a result, or could have been given one: nobody can score what was not filmed. Shares of scored strokes are taken of these.
    public var isDue: Bool { Self.isDue(outcome, filmed: filmed) }
    static func isDue(_ outcome: ShotOutcome?, filmed: Bool?) -> Bool { outcome != nil || filmed != false }

    public var id: String { sessionID + "/" + eventID }
    /// `nil` when the player was not seen, or too far away to measure.
    public var movement: Movement? { runMPS.map(TrackSmoother.movement) }

    public init(eventID: String, sessionID: String, kind: StrokeKind, swingDPS: Double, runMPS: Double?, depthM: Double?,
                minute: Double, outcome: ShotOutcome?, recordedAt: Double? = nil, filmed: Bool? = nil) {
        self.recordedAt = recordedAt; self.filmed = filmed
        self.eventID = eventID; self.sessionID = sessionID; self.kind = kind; self.swingDPS = swingDPS
        self.runMPS = runMPS; self.depthM = depthM; self.minute = minute; self.outcome = outcome
    }

    enum CodingKeys: String, CodingKey {
        case eventID = "event_id", sessionID = "session_id", kind, swingDPS = "swing_dps"
        case runMPS = "run_mps", depthM = "depth_m", minute, outcome, recordedAt = "recorded_at", filmed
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
        try box.encode(filmed, forKey: .filmed)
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
    /// Forehands that wait because fewer than 80% of the usable ones in their session that are due (`ShotRow.isDue`) have a result.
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
    public var unrecorded: [String: [String]]
    /// Blocks that can never be finished: played in a session whose strokes are known, but without one clear result. They have to be played again.
    public var void: [String]

    public var id: String { trialID }
    public var isComplete: Bool { plannedBlocks > 0 && finished.count >= plannedBlocks }

    public init(trialID: String, plannedBlocks: Int, playedBlocks: Int, finished: [TrialBlock], unrecorded: [String: [String]], void: [String] = []) {
        self.trialID = trialID; self.plannedBlocks = plannedBlocks; self.playedBlocks = playedBlocks
        self.finished = finished; self.unrecorded = unrecorded; self.void = void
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
