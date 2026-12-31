import Foundation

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
                if usable[row.sessionID] == nil {
                    order.append(row.sessionID)
                    usable[row.sessionID] = 0
                }
                if row.isDue { usable[row.sessionID, default: 0] += 1 }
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
