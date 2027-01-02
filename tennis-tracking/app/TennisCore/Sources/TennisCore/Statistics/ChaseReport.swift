import Foundation

/// Whether the player misses more on the run than standing, with the same kind of stroke at the same place of the rally, as far behind the baseline.
public struct ChaseReport: Equatable, Sendable {
    /// One kind, as it was counted: nothing is taken out.
    public struct Kind: Equatable, Sendable {
        public let own: HandKind
        public let standing: MissCount
        public let running: MissCount
        /// The share of strokes that are not of the usual way of hitting; `nil` when the ways are not told apart.
        public let otherStanding: Double?
        public let otherRunning: Double?
    }

    public internal(set) var grade: LostReport.Grade
    public internal(set) var missing: QuestionGap?
    /// About how many more strokes with a clear result until seeing nothing means something.
    public internal(set) var needed: Int
    public internal(set) var look: SeasonLook
    public internal(set) var until: Date?
    /// How much more is missed on the run.
    public internal(set) var difference = PooledSlope()
    public internal(set) var standing = MissCount()
    public internal(set) var running = MissCount()
    public internal(set) var kinds: [Kind] = []
    public internal(set) var mixed: MixedWays?
    /// What another way of hitting on the run costs, and what running costs when the way stays the same. `nil` when that cannot be told.
    public internal(set) var byWay: PooledSlope?
    public internal(set) var sameWay: PooledSlope?
    /// How much more often the player hits another way on the run.
    public internal(set) var shift: PooledSlope?

    public var isFound: Bool { grade == .clear || grade == .hint }
}

extension SeasonQuestions {
    public func chase() -> ChaseReport {
        let look = SeasonLook(sessions.map { played in played.known.filter { Advice.ground.contains(played.strokes[$0].stroke.kind) }.count }, least: TennisConfig.askHintSessions)
        let sessions = sessions.prefix(look.sessions)
        var report = ChaseReport(grade: .few, needed: look.missing, look: look, until: until(look))
        func few(_ missing: QuestionGap) -> ChaseReport {
            report.missing = gap(missing)
            return report
        }

        let every = sessions.map { played in played.strokes.indices.filter { played.strokes[$0].isGround && played.strokes[$0].runs != nil } }
        let strokes = zip(sessions, every).flatMap { played, own in own.map { played.strokes[$0] } }
        guard !strokes.isEmpty else { return few(.video) }

        func slope(_ played: Played, _ own: [Int], byGroup: Bool = false, _ y: (SeasonStroke) -> Bool) -> SessionSlope {
            let strokes = own.map { played.strokes[$0] }
            return SessionSlope(x: strokes.map { $0.runs == true ? 1 : 0 }, y: strokes.map { y($0) ? 1 : 0 },
                                by: [strokes.map(\.stroke.t), strokes.map { Advice.rounded($0.stroke.depthM) }], groups: own.map { played.stratum($0, byGroup: byGroup) })
        }
        let scored = zip(sessions, every).map { played, own in Set(own).intersection(played.known).sorted() }
        // A session where only one of the two was done tells nothing, neither with the ways nor without.
        let parts = zip(sessions, scored).map { played, own in
            (whole: slope(played, own) { $0.stroke.isMiss == true }, same: slope(played, own, byGroup: true) { $0.stroke.isMiss == true })
        }.filter { $0.whole.weight > 0 }

        let moved = strokes.filter(isSplit), kinds = Self.used(strokes)
        if min(moved.filter { $0.runs == true }.count, moved.filter { $0.runs == false }.count) >= TennisConfig.adviceMinStrokes {
            report.shift = PooledSlope(zip(sessions, every).map { played, own in slope(played, own.filter { isSplit(played.strokes[$0]) }) { !isUsual($0) } })
        }
        let results = zip(sessions, scored).flatMap { played, own in own.map { played.strokes[$0] } }
        let standing = results.filter { $0.runs == false }, running = results.filter { $0.runs == true }
        report.standing = MissCount(standing)
        report.running = MissCount(running)
        report.kinds = kinds.map { kind in
            func other(_ runs: Bool) -> Double? {
                let own = moved.filter { $0.own == kind && $0.runs == runs }
                return own.isEmpty ? nil : Double(own.filter { !isUsual($0) }.count) / Double(own.count)
            }
            return ChaseReport.Kind(own: kind, standing: MissCount(standing.filter { $0.own == kind }), running: MissCount(running.filter { $0.own == kind }),
                                    otherStanding: other(false), otherRunning: other(true))
        }
        guard min(standing.count, running.count) >= TennisConfig.adviceMinStrokes else {
            report.difference.strokes = results.count
            return few(sessions.contains { !$0.known.isEmpty } ? .running : .results)
        }

        report.mixed = mixed(kinds)
        if report.mixed == nil, parts.filter({ $0.same.weight > 0 }).count >= TennisConfig.askHintSessions {
            // Two looks at the same strokes, so each at half the level.
            report.byWay = Self.difference(parts.map(\.whole), parts.map(\.same))
            var same = PooledSlope(parts.map(\.same), level: 0.05 / 2)
            same.p = min(1, 2 * same.p)
            report.sameWay = same
        }
        report.difference = PooledSlope(parts.map(\.whole))
        report.grade = report.difference.grade
        if report.grade == .few { return few(.sessions) }
        if look.isEarly || (report.grade == .none && look.have < TennisConfig.adviceEnough) { (report.grade, report.missing) = (.few, .strokes) }
        return report
    }

    /// Between two means over the same sessions. How sure it is comes from leaving out one session at a time (the jackknife).
    private static func difference(_ whole: [SessionSlope], _ same: [SessionSlope]) -> PooledSlope {
        func mean(_ parts: [SessionSlope], without skipped: Int?) -> Double {
            let kept = parts.indices.filter { $0 != skipped }.map { parts[$0] }, sum = kept.reduce(0) { $0 + $1.weight }
            return sum > 0 ? kept.reduce(0) { $0 + $1.weight * $1.value } / sum : 0
        }
        func gap(without skipped: Int?) -> Double { mean(whole, without: skipped) - mean(same, without: skipped) }
        let count = Double(whole.count), left = whole.indices.map { gap(without: $0) }, middle = left.reduce(0, +) / count
        let error = ((count - 1) / count * left.reduce(0) { $0 + ($1 - middle) * ($1 - middle) }).squareRoot()
        let reach = StudentT.quantile(twoSided: 0.05 / 2, freedom: count - 1) * error
        var found = PooledSlope()
        let d = gap(without: nil)
        (found.d, found.se, found.low, found.high, found.sessions) = (d, error, d - reach, d + reach, whole.count)
        if error > PooledSlope.noise { found.p = min(1, 2 * StudentT.tail(abs(d) / error, freedom: count - 1)) }
        return found
    }
}
