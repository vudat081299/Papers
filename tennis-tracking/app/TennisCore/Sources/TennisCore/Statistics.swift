import Foundation

public enum ShotTable {
    /// `strokes` come from the model; add hand-made ones with `StrokeEvent.manual` first, a label alone has no swing speed.
    /// `positions` are the raw sightings of `positions.json`. `startT` is the start of the session on the Watch clock.
    public static func build(session: SessionInfo, strokes: [StrokeEvent], labels: [StrokeLabel], outcomes: [OutcomeRecord],
                             positions: [PositionRecord], startT: Double) -> [ShotRow] {
        let label = Dictionary(labels.map { ($0.eventID, $0) }, uniquingKeysWith: { $1.updatedAt >= $0.updatedAt ? $1 : $0 })
        let outcome = attach(outcomes, to: strokes)
        let seen = positions.compactMap { record in record.point.map { (t: record.tVideo, point: $0) } }.sorted { $0.t < $1.t }
        let t = seen.map(\.t)
        let track = TrackSmoother.smooth(t: t, points: seen.map(\.point))
        return strokes.sorted { $0.tWatch < $1.tWatch }.compactMap { stroke in
            let own = label[stroke.eventID]
            let kind = own?.kind ?? stroke.kind
            guard own?.deleted != true, kind != .none else { return nil }
            let place = stroke.tVideo.flatMap { TrackSmoother.position(at: $0, t: t, points: track) }
            let isFar = place.map { Court.isFar(x: $0.x) } ?? false
            return ShotRow(eventID: stroke.eventID, sessionID: session.sessionID, kind: kind, swingDPS: stroke.peakDPS,
                           runMPS: isFar ? nil : stroke.tVideo.flatMap { TrackSmoother.runSpeed(at: $0, t: t, points: track) },
                           depthM: place.map { Court.depth(x: $0.x) },
                           minute: (stroke.tWatch - startT) / 60, outcome: outcome[stroke.eventID]?.outcome,
                           recordedAt: outcome[stroke.eventID]?.updatedAt)
        }
    }

    /// The newest result of each stroke. A result whose stroke has another id since `strokes.json` was made anew goes to
    /// the nearest stroke without one, by `t_watch`.
    private static func attach(_ outcomes: [OutcomeRecord], to strokes: [StrokeEvent]) -> [String: OutcomeRecord] {
        let newest = Dictionary(outcomes.map { ($0.eventID, $0) }, uniquingKeysWith: { $1.updatedAt >= $0.updatedAt ? $1 : $0 })
        let known = Set(strokes.map(\.eventID))
        var result = newest.filter { known.contains($0.key) }
        let free = strokes.filter { result[$0.eventID] == nil }
        let lost = newest.values.filter { !known.contains($0.eventID) }
        var pairs: [(gap: Double, stroke: StrokeEvent, record: OutcomeRecord)] = []
        for record in lost {
            guard let t = record.tWatch else { continue }
            for stroke in free where abs(stroke.tWatch - t) < TennisConfig.eventMatchSeconds {
                pairs.append((abs(stroke.tWatch - t), stroke, record))
            }
        }
        var used: Set<String> = []
        for pair in pairs.sorted(by: { ($0.gap, $0.stroke.tWatch, $0.record.eventID) < ($1.gap, $1.stroke.tWatch, $1.record.eventID) })
        where result[pair.stroke.eventID] == nil && !used.contains(pair.record.eventID) {
            result[pair.stroke.eventID] = pair.record
            used.insert(pair.record.eventID)
        }
        return result
    }
}

public enum MissAnalysis {
    /// BQ4 and BQ8, on the rows of any number of sessions, in any order.
    public static func run(_ rows: [ShotRow]) -> MissReport {
        let selection = Selection(rows)
        let shots = selection.shots
        var report = MissReport(verdict: .notEnough, n: shots.count, runningCount: selection.running,
                                standingCount: shots.count - selection.running, sessions: selection.sessions.count,
                                droppedSessions: selection.dropped, unsureCount: selection.unsure,
                                recordedCount: selection.recorded, available: selection.available, nextLook: selection.nextLook,
                                withoutPosition: selection.withoutPosition, unfinished: selection.unfinished)
        if let reason = selection.refusal {
            report.verdict = reason
            return report
        }
        guard let model = selection.fit(), let effect = model.interval(Selection.runningColumn, groups: selection.groups) else { return report }
        report.verdict = verdict(effect)
        report.coefficient = effect.coefficient
        report.ciLow = effect.low
        report.ciHigh = effect.high
        guard report.verdict == .moreMisses || report.verdict == .fewerMisses else { return report }
        let ifRunning = model.probabilities(setting: Selection.runningColumn, to: 1)
        let ifStanding = model.probabilities(setting: Selection.runningColumn, to: 0)
        report.runningRate = Stats.mean(ifRunning)
        report.standingRate = Stats.mean(ifStanding)
        if report.verdict == .moreMisses {
            report.saved = shots.indices.reduce(0) { shots[$1].running ? $0 + ifRunning[$1] - ifStanding[$1] : $0 }
        }
        return report
    }

    /// BQ5 on rows of one drill only: another drill late in the session would look like fatigue.
    /// Use `fatigue(sessions:)` to have the drill chosen.
    public static func fatigue(_ rows: [ShotRow]) -> FatigueReport {
        let selection = Selection(rows)
        var report = FatigueReport(verdict: .notEnough, n: selection.shots.count, sessions: selection.sessions.count,
                                   available: selection.available, nextLook: selection.nextLook, unfinished: selection.unfinished)
        guard selection.sessions.count >= TennisConfig.missMinSessions else { return report }
        if let reason = selection.refusal {
            report.verdict = reason
            return report
        }
        guard let effect = selection.fit()?.interval(Selection.minuteColumn, groups: selection.groups) else { return report }
        report.verdict = verdict(effect)
        report.coefficient = effect.coefficient
        report.ciLow = effect.low
        report.ciHigh = effect.high
        return report
    }

    /// BQ5 on the drill with the most usable sessions, then the most forehands. Sessions without a drill are left out.
    public static func fatigue(sessions: [(info: SessionInfo, rows: [ShotRow])]) -> FatigueReport {
        var drills: [String: [ShotRow]] = [:]
        for session in sessions {
            guard let drill = session.info.drill?.trimmingCharacters(in: .whitespacesAndNewlines), !drill.isEmpty else { continue }
            drills[drill, default: []] += session.rows
        }
        let ranked = drills.map { name, rows in
            (name: name, usable: Selection(rows).usableSessions, forehands: rows.filter { $0.kind == .forehand }.count)
        }
        // The name only settles a full tie, so that the answer does not depend on dictionary order.
        let best = ranked.max { ($0.usable, $0.forehands, $1.name) < ($1.usable, $1.forehands, $0.name) }
        guard let best else { return FatigueReport(verdict: .notEnough, n: 0, sessions: 0) }
        var report = fatigue(drills[best.name] ?? [])
        report.drill = best.name
        return report
    }

    private static func verdict(_ effect: LogisticModel.Interval) -> MissVerdict {
        if let low = effect.low, low > 0 { return .moreMisses }
        if let high = effect.high, high < 0 { return .fewerMisses }
        return .noDifferenceSeen
    }

    /// The forehands both questions are asked of: those of the sessions up to the last milestone reached (240, 480, 960... strokes).
    /// Looking again after every session would find something by chance for one player in five.
    private struct Selection {
        struct Shot { let running: Bool; let miss: Bool; let depth, swing, minute: Double; let session: String }

        static let runningColumn = 1
        static let minuteColumn = 4

        let shots: [Shot]
        /// Used sessions, sorted.
        let sessions: [String]
        let dropped: Int
        let unsure: Int
        let recorded: Int
        let available: Int
        let nextLook: Int?
        let withoutPosition: Int
        let unfinished: Int
        let usableSessions: Int
        private let hasLook: Bool

        var running: Int { shots.filter(\.running).count }
        /// Which session each shot belongs to, as an index into `sessions`.
        var groups: [Int] {
            let index = Dictionary(uniqueKeysWithValues: sessions.enumerated().map { ($1, $0) })
            return shots.map { index[$0.session] ?? 0 }
        }

        /// Sessions in which most usable forehands have a result, in the order the results were entered. A session half
        /// recorded would change the answer with every tap, and it holds the strokes that are easiest to remember.
        private static func finished(_ rows: [ShotRow]) -> [String] {
            var order: [String] = []
            var usable: [String: Int] = [:]
            var times: [String: [Double]] = [:]
            for row in rows where row.kind == .forehand && row.depthM != nil {
                guard let run = row.runMPS, TrackSmoother.movement(run) != .between else { continue }
                if usable[row.sessionID] == nil { order.append(row.sessionID) }
                usable[row.sessionID, default: 0] += 1
                if row.outcome != nil { times[row.sessionID, default: []].append(row.recordedAt ?? 0) }
            }
            let done = order.enumerated().compactMap { position, id -> (time: Double, position: Int, id: String)? in
                guard let known = times[id]?.sorted(), Double(known.count) >= TennisConfig.missMinRecorded * Double(usable[id] ?? 0) else { return nil }
                return (known[(known.count - 1) / 2], position, id)
            }
            return done.sorted { ($0.time, $0.position) < ($1.time, $1.position) }.map(\.id)
        }

        /// Before the first milestone everything usable is kept, to be counted.
        init(_ rows: [ShotRow]) {
            let recorded = rows.filter { $0.kind == .forehand && $0.outcome != nil }
            let known = recorded.compactMap { row -> Shot? in
                guard let miss = row.outcome?.isMiss, let run = row.runMPS, let depth = row.depthM else { return nil }
                let movement = TrackSmoother.movement(run)
                guard movement != .between else { return nil }
                return Shot(running: movement == .running, miss: miss, depth: depth, swing: row.swingDPS,
                            minute: row.minute, session: row.sessionID)
            }
            // With only one group in a session, the effect of running cannot be told from the effect of that day.
            let withRunning = Set(known.filter(\.running).map(\.session))
            let withStanding = Set(known.filter { !$0.running }.map(\.session))
            let usable = withRunning.intersection(withStanding)
            let order = Self.finished(rows).filter(usable.contains)
            let all = known.filter { order.contains($0.session) }
            unfinished = known.filter { usable.contains($0.session) }.count - all.count
            var goal = TennisConfig.missMinTotal
            var look: [Shot]?
            var taken: [Shot] = []
            for (index, session) in order.enumerated() {
                taken += all.filter { $0.session == session }
                let running = taken.filter(\.running).count
                guard taken.count >= goal, min(running, taken.count - running) >= TennisConfig.missMinGroup, index + 1 >= TennisConfig.missMinSessions else { continue }
                look = taken
                while goal <= taken.count { goal *= 2 }
            }
            shots = look ?? all
            hasLook = look != nil
            available = all.count
            usableSessions = order.count
            nextLook = goal > all.count ? goal : nil
            sessions = Set(shots.map(\.session)).sorted()
            dropped = withRunning.union(withStanding).count - usable.count
            unsure = recorded.filter { $0.outcome == .unsure }.count
            self.recorded = recorded.count
            withoutPosition = recorded.filter { $0.outcome?.isMiss != nil && ($0.runMPS == nil || $0.depthM == nil) }.count
        }

        /// Why there can be no fit, if so.
        var refusal: MissVerdict? {
            if Double(unsure) > TennisConfig.missMaxUnsure * Double(recorded) { return .tooManyUnsure }
            let misses = shots.filter(\.miss).count
            return hasLook && misses > 0 && misses < shots.count ? nil : .notEnough
        }

        func fit() -> LogisticModel? {
            let swing = Self.standardised(shots.map(\.swing))
            let minute = Self.standardised(shots.map(\.minute))
            let dummies = sessions.dropFirst()
            let design = shots.indices.map { i in
                [1, shots[i].running ? 1 : 0, shots[i].depth, swing[i], minute[i]] + dummies.map { $0 == shots[i].session ? 1 : 0 }
            }
            return LogisticModel(design, shots.map(\.miss))
        }

        private static func standardised(_ values: [Double]) -> [Double] {
            let mean = Stats.mean(values)
            let deviation = Stats.mean(values.map { ($0 - mean) * ($0 - mean) }).squareRoot()
            return values.map { deviation > 0 ? ($0 - mean) / deviation : 0 }
        }
    }
}

/// Logistic regression with a tiny ridge on every coefficient but the first (the intercept).
struct LogisticModel {
    typealias Interval = (coefficient: Double, low: Double?, high: Double?)

    /// Non-zero entries of each row: with many sessions nearly all the dummies are zero.
    private let rows: [[(column: Int, value: Double)]]
    private let isOne: [Bool]
    private let size: Int
    private(set) var beta: [Double]
    private var top = 0.0

    /// `nil` when Newton's method breaks down.
    init?(_ design: [[Double]], _ isOne: [Bool]) {
        guard let size = design.first?.count else { return nil }
        self.size = size
        self.isOne = isOne
        rows = design.map { row in row.indices.filter { row[$0] != 0 }.map { ($0, row[$0]) } }
        beta = [Double](repeating: 0, count: size)
        guard let best = maximise(from: beta, holding: nil) else { return nil }
        beta = best.beta
        top = best.value
    }

    func probabilities(setting column: Int, to value: Double) -> [Double] {
        rows.map { row in
            let rest = row.reduce(0) { $1.column == column ? $0 : $0 + $1.value * beta[$1.column] }
            return Self.logistic(rest + value * beta[column])
        }
    }

    /// How far twice the log-likelihood may drop inside the interval of a coefficient. A habit that differs from day to day
    /// makes every stroke of a session wrong in the same way, so the sessions, not the strokes, say how sure the answer is:
    /// Student's t over sessions, times how much more they differ than chance alone explains.
    private func cutoff(_ column: Int, groups: [Int]) -> Double? {
        guard let row = Cholesky(lower: curvature(at: beta).hessian)?.solve((0..<size).map { $0 == column ? 1 : 0 }) else { return nil }
        var pull = [Double](repeating: 0, count: (groups.max() ?? 0) + 1)
        var information = pull
        for (index, entries) in rows.enumerated() {
            let p = Self.logistic(entries.reduce(0) { $0 + $1.value * beta[$1.column] })
            // The part of the column that no other column explains.
            let own = entries.reduce(0) { $0 + $1.value * row[$1.column] } / row[column]
            pull[groups[index]] += own * ((isOne[index] ? 1 : 0) - p)
            information[groups[index]] += p * (1 - p) * own * own
        }
        let known = information.indices.filter { information[$0] > 0 }
        guard known.count > 1 else { return .infinity }
        let excess = known.reduce(0) { $0 + pull[$1] * pull[$1] / information[$1] } / Double(known.count - 1)
        let t = StudentT.quantile(twoSided: TennisConfig.missLookAlpha, freedom: known.count - 1)
        return max(1, excess) * t * t
    }

    /// Profile-likelihood interval at the level of one look: where fixing the coefficient costs more than chance would, with all others refitted.
    /// `groups`: the session of each row. An end is `nil` when the search range ends first. `nil` as a whole when a refit breaks down.
    func interval(_ column: Int, groups: [Int]) -> Interval? {
        guard let cutoff = cutoff(column, groups: groups) else { return nil }
        let limit = TennisConfig.missBetaLimit
        let center = min(max(beta[column], -limit), limit)

        func isOutside(_ value: Double) -> Bool? {
            var start = beta
            start[column] = value
            return maximise(from: start, holding: column).map { 2 * (top - $0.value) > cutoff }
        }
        // Outer `nil`: a refit failed. Inner `nil`: unbounded.
        func end(_ edge: Double) -> Double?? {
            guard edge != center else { return .some(nil) }
            guard let centerIsOutside = isOutside(center), let edgeIsOutside = isOutside(edge) else { return nil }
            guard edgeIsOutside, !centerIsOutside else { return .some(nil) }
            var inside = center
            var outside = edge
            while abs(outside - inside) > 1e-9 {
                let middle = (inside + outside) / 2
                guard let isOut = isOutside(middle) else { return nil }
                if isOut { outside = middle } else { inside = middle }
            }
            return .some((inside + outside) / 2)
        }
        guard let low = end(-limit), let high = end(limit) else { return nil }
        return (beta[column], low, high)
    }

    private static func logistic(_ x: Double) -> Double { 1 / (1 + exp(-x)) }

    /// Log-likelihood minus the ridge. Written so that it neither overflows nor loses a tiny probability.
    private func objective(_ beta: [Double]) -> Double {
        var sum = 0.0
        for (row, one) in zip(rows, isOne) {
            let x = row.reduce(0) { $0 + $1.value * beta[$1.column] }
            let signed = one ? x : -x
            sum -= signed > 0 ? log1p(exp(-signed)) : log1p(exp(signed)) - signed
        }
        return sum - TennisConfig.missRidge / 2 * beta.dropFirst().reduce(0) { $0 + $1 * $1 }
    }

    /// Lower triangle of the negative second derivative of `objective`, and the first derivative.
    private func curvature(at beta: [Double]) -> (hessian: [[Double]], gradient: [Double]) {
        var hessian = [[Double]](repeating: [Double](repeating: 0, count: size), count: size)
        var gradient = [Double](repeating: 0, count: size)
        for (row, one) in zip(rows, isOne) {
            let p = Self.logistic(row.reduce(0) { $0 + $1.value * beta[$1.column] })
            let residual = (one ? 1 : 0) - p
            let weight = p * (1 - p)
            // Columns ascend within a row, so this fills the lower triangle only.
            for (position, a) in row.enumerated() {
                gradient[a.column] += a.value * residual
                for b in row[...position] { hessian[a.column][b.column] += weight * a.value * b.value }
            }
        }
        for i in 1..<max(1, size) {
            hessian[i][i] += TennisConfig.missRidge
            gradient[i] -= TennisConfig.missRidge * beta[i]
        }
        return (hessian, gradient)
    }

    /// Newton's method, halving a step that would make the fit worse.
    private func maximise(from start: [Double], holding fixed: Int?) -> (beta: [Double], value: Double)? {
        var beta = start
        var value = objective(beta)
        for _ in 0..<TennisConfig.missMaxIter {
            var (hessian, gradient) = curvature(at: beta)
            if let fixed {
                for i in 0..<size { hessian[max(i, fixed)][min(i, fixed)] = i == fixed ? 1 : 0 }
                gradient[fixed] = 0
            }
            guard let factor = Cholesky(lower: hessian) else { return nil }
            var step = factor.solve(gradient)
            guard step.allSatisfy(\.isFinite) else { return nil }
            if step.map(abs).max() ?? 0 < TennisConfig.missTolerance { break }
            var next = zip(beta, step).map { $0 + $1 }
            var nextValue = objective(next)
            // The slack is rounding noise: near the top a good step can look worse by a few units in the last place.
            let slack = 1e-12 * (1 + abs(value))
            while !(nextValue >= value - slack) {
                step = step.map { $0 / 2 }
                guard step.map(abs).max() ?? 0 >= TennisConfig.missTolerance else { return (beta, value) }
                next = zip(beta, step).map { $0 + $1 }
                nextValue = objective(next)
            }
            beta = next
            value = nextValue
        }
        return (beta, value)
    }

    private struct Cholesky {
        private var l: [[Double]]

        /// `nil` when the matrix is not positive definite. Only the lower triangle is read.
        init?(lower a: [[Double]]) {
            l = a
            for i in a.indices {
                for j in 0...i {
                    var sum = a[i][j]
                    for k in 0..<j { sum -= l[i][k] * l[j][k] }
                    if i == j {
                        guard sum > 0 else { return nil }
                        l[i][i] = sum.squareRoot()
                    } else {
                        l[i][j] = sum / l[j][j]
                    }
                }
            }
        }

        func solve(_ b: [Double]) -> [Double] {
            var x = b
            for i in x.indices {
                for k in 0..<i { x[i] -= l[i][k] * x[k] }
                x[i] /= l[i][i]
            }
            for i in x.indices.reversed() {
                for k in (i + 1)..<max(i + 1, x.count) { x[i] -= l[k][i] * x[k] }
                x[i] /= l[i][i]
            }
            return x
        }
    }
}

enum StudentT {
    /// The value that |t| exceeds with probability `alpha`.
    static func quantile(twoSided alpha: Double, freedom: Int) -> Double {
        var (low, high) = (0.0, 1.0)
        while inside(high, freedom) < 1 - alpha { (low, high) = (high, 2 * high) }
        while high - low > 1e-12 * high {
            let middle = (low + high) / 2
            if inside(middle, freedom) < 1 - alpha { low = middle } else { high = middle }
        }
        return (low + high) / 2
    }

    /// P(|T| ≤ t), the finite sum for a whole number of degrees of freedom (Abramowitz and Stegun 26.7.3 and 26.7.4).
    private static func inside(_ t: Double, _ freedom: Int) -> Double {
        let angle = atan(t / Double(freedom).squareRoot())
        let isOdd = freedom % 2 == 1
        var term = isOdd ? cos(angle) : 1
        var sum = freedom == 1 ? 0 : term
        for k in stride(from: isOdd ? 3 : 2, to: freedom, by: 2) {
            term *= Double(k - 1) / Double(k) * cos(angle) * cos(angle)
            sum += term
        }
        return isOdd ? 2 / .pi * (angle + sin(angle) * sum) : sin(angle) * sum
    }
}

/// The same generator as the Python side, so a seed gives the same shuffles in both.
public struct SplitMix64: Sendable {
    private var state: UInt64

    public init(seed: UInt64) { state = seed }

    public mutating func next() -> UInt64 {
        state &+= 0x9E37_79B9_7F4A_7C15
        var z = state
        z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
        z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
        return z ^ (z >> 31)
    }

    /// Fisher–Yates from the last element down.
    public mutating func shuffle<T>(_ values: inout [T]) {
        guard values.count > 1 else { return }
        for i in stride(from: values.count - 1, through: 1, by: -1) {
            values.swapAt(i, Int(next() % UInt64(i + 1)))
        }
    }
}

public enum TrialAnalysis {
    /// Gathers the blocks of every trial, sorted by trial id. A block played again counts only the last time.
    public static func tallies(_ sessions: [TrialSession]) -> [TrialTally] {
        struct Played { let block: BlockRecord; let session: TrialSession; let order: Int }
        var last: [String: Played] = [:]
        var order = 0
        // Later wins, and video clocks of two sessions cannot be compared, so the start of the session decides.
        for session in sessions.sorted(by: { ($0.info.startedAt, $0.info.sessionID) < ($1.info.startedAt, $1.info.sessionID) }) {
            for block in session.blocks where block.trialID != nil && (block.arm == "old" || block.arm == "new") {
                last[block.blockID] = Played(block: block, session: session, order: order)
                order += 1
            }
        }
        let trials = Dictionary(grouping: last.values) { $0.block.trialID ?? "" }
        return trials.map { trialID, played in
            var tally = TrialTally(trialID: trialID, plannedBlocks: played.compactMap(\.block.plannedBlocks).max() ?? 0,
                                   playedBlocks: played.count, finished: [], unrecorded: [:])
            for item in played.sorted(by: { $0.order < $1.order }) {
                let inside = Set(item.session.strokes.filter { stroke in
                    stroke.tVideo.map { $0 >= item.block.startT && $0 <= item.block.endT } ?? false
                }.map(\.eventID))
                let outcomes = item.session.rows.filter { inside.contains($0.eventID) }.map(\.outcome)
                let missing = outcomes.filter { $0 == nil }.count
                if missing > 0 { tally.unrecorded[item.session.info.sessionID, default: 0] += missing }
                let clear = outcomes.compactMap { $0?.isMiss }
                guard missing == 0, !clear.isEmpty, let arm = item.block.arm else { continue }
                tally.finished.append(TrialBlock(arm: arm, in: clear.filter { !$0 }.count, total: clear.count))
            }
            return tally
        }.sorted { $0.trialID < $1.trialID }
    }

    /// The verdict of a trial. Before every planned block is finished it is `notEnough`, with counts only:
    /// looking early and stopping at a good moment finds effects that are not there.
    public static func run(_ tally: TrialTally, seed: UInt64) -> TrialReport {
        if tally.isComplete { return run(tally.finished, seed: seed) }
        return summary(tally.finished)
    }

    private static func summary(_ blocks: [TrialBlock]) -> TrialReport {
        let old = blocks.filter { $0.arm == "old" }
        let new = blocks.filter { $0.arm == "new" }
        return TrialReport(verdict: .notEnough, oldBlocks: old.count, newBlocks: new.count,
                           oldStrokes: old.reduce(0) { $0 + $1.total }, newStrokes: new.reduce(0) { $0 + $1.total })
    }

    /// The calculation alone. Blocks without a clear result are left out.
    public static func run(_ blocks: [TrialBlock], seed: UInt64) -> TrialReport {
        let used = blocks.filter { $0.total > 0 && ($0.arm == "old" || $0.arm == "new") }
        var report = summary(used)
        guard min(report.oldBlocks, report.newBlocks) >= TennisConfig.trialMinBlocks else { return report }

        let rates = used.map { Double($0.in) / Double($0.total) }
        var isNew = used.map { $0.arm == "new" }
        func difference() -> Double {
            var sums = (old: 0.0, new: 0.0)
            for i in rates.indices { if isNew[i] { sums.new += rates[i] } else { sums.old += rates[i] } }
            return sums.new / Double(report.newBlocks) - sums.old / Double(report.oldBlocks)
        }
        let observed = difference()
        var generator = SplitMix64(seed: seed)
        var extreme = 0
        for _ in 0..<TennisConfig.trialPermutations {
            generator.shuffle(&isNew)
            if abs(difference()) >= abs(observed) - 1e-12 { extreme += 1 }
        }
        let p = Double(extreme + 1) / Double(TennisConfig.trialPermutations + 1)
        report.diff = observed
        report.p = p
        report.verdict = p < TennisConfig.trialAlpha ? (observed > 0 ? .works : .worse) : .unclear
        return report
    }
}

public struct TrialPlan: Sendable {
    /// Order of the blocks, drawn before play: `blocksPerArm` times `"old"` and as many `"new"`.
    public static func make(blocksPerArm: Int, seed: UInt64) -> [String] {
        let count = max(0, blocksPerArm)
        var order = [String](repeating: "old", count: count) + [String](repeating: "new", count: count)
        var generator = SplitMix64(seed: seed)
        generator.shuffle(&order)
        return order
    }
}

public enum SessionSummary {
    public static func counts(_ rows: [ShotRow]) -> [StrokeKind: Int] {
        rows.reduce(into: [:]) { $0[$1.kind, default: 0] += 1 }
    }

    /// Pass the rows of one kind: a serve and a volley do not share a normal swing speed. `nil` below 30 strokes.
    public static func swing(_ rows: [ShotRow]) -> SwingSpread? {
        guard rows.count >= TennisConfig.swingMinStrokes else { return nil }
        let speeds = rows.map(\.swingDPS)
        return SwingSpread(n: speeds.count, median: Stats.median(speeds),
                           q1: Stats.quantile(speeds, 0.25), q3: Stats.quantile(speeds, 0.75))
    }

    /// The band of numbers that are not unusual, around the median of the earlier sessions; `nil` with too few of them.
    /// `history` holds the earlier sessions only. Every session in it, and the one judged, must have at least
    /// `TennisConfig.unusualMinStrokes` strokes behind its number; the functions below that take counts see to that.
    public static func usualRange(noise: Double, history: [Double]) -> (low: Double, high: Double)? {
        guard history.count >= TennisConfig.unusualMinHistory, noise.isFinite else { return nil }
        let center = Stats.median(history)
        let spread = TennisConfig.madScale * Stats.median(history.map { abs($0 - center) })
        let allowed = max(TennisConfig.unusualMADs * spread, TennisConfig.unusualNoise * noise)
        return (center - allowed, center + allowed)
    }

    public static func unusual(value: Double, noise: Double, history: [Double]) -> UnusualVerdict {
        verdict(value, usualRange(noise: noise, history: history))
    }

    private static func verdict(_ value: Double, _ range: (low: Double, high: Double)?) -> UnusualVerdict {
        guard let range else { return .notEnough }
        return value > range.high ? .high : value < range.low ? .low : .usual
    }

    /// Chance variation of a share: `n` strokes now, `earlier` strokes in all the earlier sessions together.
    public static func rateNoise(history: [Double], n: Int, earlier: Int) -> Double {
        guard !history.isEmpty, n > 0, earlier > 0 else { return .infinity }
        let p = min(max(Stats.median(history), 0.01), 0.99)
        return (p * (1 - p) * (1 / Double(n) + 1 / Double(earlier))).squareRoot()
    }

    /// Chance variation of a median swing speed.
    public static func swingNoise(_ spread: SwingSpread, earlier: Int) -> Double {
        guard spread.n > 0, earlier > 0 else { return .infinity }
        // 1.349 turns the middle half into a standard deviation; a median varies 1.2533 times as much as a mean.
        return 1.2533 * spread.iqr / 1.349 * (1 / Double(spread.n) + 1 / Double(earlier)).squareRoot()
    }

    /// Usual range of a share for a session of `n` strokes, cut to 0…1. Earlier sessions with too few strokes are skipped.
    public static func usualRateRange(n: Int, earlier: [(value: Double, n: Int)]) -> (low: Double, high: Double)? {
        guard n >= TennisConfig.unusualMinStrokes else { return nil }
        let history = earlier.filter { $0.n >= TennisConfig.unusualMinStrokes }
        let values = history.map(\.value)
        let noise = rateNoise(history: values, n: n, earlier: history.reduce(0) { $0 + $1.n })
        return usualRange(noise: noise, history: values).map { (max(0, $0.low), min(1, $0.high)) }
    }

    /// Usual range of the median swing speed of one kind of stroke, for a session as varied as `now`.
    public static func usualSwingRange(_ now: SwingSpread, earlier: [SwingSpread]) -> (low: Double, high: Double)? {
        guard now.n >= TennisConfig.unusualMinStrokes else { return nil }
        let history = earlier.filter { $0.n >= TennisConfig.unusualMinStrokes }
        return usualRange(noise: swingNoise(now, earlier: history.reduce(0) { $0 + $1.n }), history: history.map(\.median))
    }

    /// BQ6 for a share such as balls in: `value` out of `n` strokes.
    public static func unusualRate(_ now: (value: Double, n: Int), earlier: [(value: Double, n: Int)]) -> UnusualVerdict {
        verdict(now.value, usualRateRange(n: now.n, earlier: earlier))
    }

    /// BQ6 for the median swing speed of one kind of stroke.
    public static func unusualSwing(_ now: SwingSpread, earlier: [SwingSpread]) -> UnusualVerdict {
        verdict(now.median, usualSwingRange(now, earlier: earlier))
    }
}
