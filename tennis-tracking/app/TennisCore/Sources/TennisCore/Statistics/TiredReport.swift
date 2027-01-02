import Foundation

/// Whether the player fades towards the end of the long sessions of one drill.
public struct TiredReport: Equatable, Sendable {
    /// Missing more; swinging softer with the same way of hitting; giving up the usual way.
    public enum Sign: String, Codable, CaseIterable, Sendable {
        case miss, turn, main

        /// Which way is worse.
        var direction: Double { self == .miss ? 1 : -1 }

        func isWorse(_ change: PooledSlope) -> Bool { (change.d ?? 0) * direction > 0 }
    }

    /// Ten minutes of every session, against the first ten of the same session.
    public struct Bin: Equatable, Sendable {
        public let minute: Int
        /// Ground strokes, with and without a result.
        public let strokes: Int
        public let misses: MissCount
        /// Only the signs that at least three sessions show.
        public let change: [Sign: PooledSlope]
    }

    /// How a sign changes in ten minutes.
    public struct Measure: Equatable, Sendable {
        public let sign: Sign
        public let strokes: Int
        public let change: PooledSlope
    }

    public internal(set) var grade = LostReport.Grade.few
    public internal(set) var missing: QuestionGap?
    /// How many more ground strokes in long sessions of this drill until the first look.
    public internal(set) var needed = 0
    /// `nil` without a long session.
    public internal(set) var look: SeasonLook?
    public internal(set) var until: Date?
    public internal(set) var drill: String?
    /// Long sessions of the drill.
    public internal(set) var sessions = 0
    public internal(set) var measures: [Measure] = []
    /// The sign that stands out the most; `change` is how much it changes in ten minutes, of `turn` as a share.
    public internal(set) var sign: Sign?
    public internal(set) var change = PooledSlope()
    public internal(set) var mixed: MixedWays?
    public internal(set) var bins: [Bin] = []
    /// From this minute on it is worse for good.
    public internal(set) var from: Int?

    public var isFound: Bool { grade == .clear || grade == .hint }
    public var isWorse: Bool { sign?.isWorse(change) ?? false }
}

extension SeasonQuestions {
    /// One number for each stroke that shows the sign, in one session.
    private struct Sample {
        var t: [Double] = []
        var y: [Double] = []
        var strata: [Stratum] = []
        var bins: [Int] { t.map(SeasonQuestions.bin) }
    }

    private static func bin(_ t: Double) -> Int { Int((t / TennisConfig.tiredBinS).rounded(.down)) }

    public func tired() -> TiredReport {
        var report = TiredReport()
        func few(_ missing: QuestionGap) -> TiredReport {
            report.missing = gap(missing)
            return report
        }

        var sessions = sessions[...]
        let mine = Set(long(sessions))
        if !mine.isEmpty {
            let look = SeasonLook(sessions.indices.map { mine.contains($0) ? sessions[$0].strokes.filter(\.isGround).count : 0 }, least: TennisConfig.tiredSessions)
            (report.look, report.until, report.needed) = (look, until(look), max(0, TennisConfig.adviceLook - look.have))
            sessions = sessions.prefix(look.sessions)
        }
        let long = long(sessions).map { sessions[$0] }
        (report.drill, report.sessions) = (long.first?.session.drill, long.count)
        guard long.count >= TennisConfig.tiredSessions else { return few(.short) }

        let signs = TiredReport.Sign.allCases
        var samples: [TiredReport.Sign: [Sample]] = [:]
        for sign in signs {
            let each = long.map { sample(sign, $0) }
            if each.reduce(0, { $0 + $1.t.count }) >= TennisConfig.tiredMinStrokes { samples[sign] = each }
        }
        guard !samples.isEmpty else { return few(sessions.contains { !$0.known.isEmpty } || !ways.isEmpty ? .sessions : .results) }
        report.measures = signs.compactMap { sign in
            guard let each = samples[sign] else { return nil }
            var change = PooledSlope(each.map { SessionSlope(x: $0.t.map { $0 / TennisConfig.tiredBinS }, y: $0.y, groups: $0.strata) }, level: 0.05 / Double(signs.count))
            change.p = sign.isWorse(change) ? min(1, change.p * Double(samples.count)) : 1
            return TiredReport.Measure(sign: sign, strokes: each.reduce(0) { $0 + $1.t.count }, change: change)
        }
        guard let best = report.measures.min(by: { $0.change.p < $1.change.p }) else { return report }
        (report.sign, report.change, report.grade) = (best.sign, best.change, best.change.grade)
        report.bins = bins(long, samples)
        report.mixed = best.sign == .miss ? nil : mixed(Self.used(long.flatMap(\.strokes)))
        if report.isFound { report.from = Self.start(report.bins, best.sign) }
        if report.grade == .few { return few(.sessions) }
        if report.look?.isEarly != false { (report.grade, report.missing) = (.few, .played) } else if report.grade == .clear, report.mixed != nil { report.grade = .hint }
        return report
    }

    /// Places of the long sessions of the drill that has the most of them; of as many, the drill that came first.
    private func long(_ sessions: ArraySlice<Played>) -> [Int] {
        var (found, order): ([String: [Int]], [String]) = ([:], [])
        for (index, played) in zip(sessions.indices, sessions) {
            guard let drill = played.session.drill, let first = played.strokes.first, let last = played.strokes.last,
                  last.stroke.t - first.stroke.t >= TennisConfig.tiredSpanS else { continue }
            if found[drill] == nil { order.append(drill) }
            found[drill, default: []].append(index)
        }
        return order.compactMap { found[$0] }.max { $0.count < $1.count } ?? []
    }

    private func sample(_ sign: TiredReport.Sign, _ played: Played) -> Sample {
        var sample = Sample()
        for index in sign == .miss ? played.known : Array(played.strokes.indices) where played.strokes[index].isGround {
            let stroke = played.strokes[index], y: Double
            switch sign {
            case .miss: y = stroke.stroke.isMiss == true ? 1 : 0
            case .turn:
                guard hasLetter(stroke), let state = ways[stroke.own]?.state, state != .few, let turn = stroke.turnDPS, turn > 0 else { continue }
                y = log(turn)
            case .main:
                guard isSplit(stroke) else { continue }
                y = isUsual(stroke) ? 1 : 0
            }
            sample.t.append(stroke.stroke.t)
            sample.y.append(y)
            sample.strata.append(played.stratum(index, byGroup: sign == .turn))
        }
        return sample
    }

    private func bins(_ long: [Played], _ samples: [TiredReport.Sign: [Sample]]) -> [TiredReport.Bin] {
        let end = long.compactMap { $0.strokes.last?.stroke.t }.max() ?? 0
        let count = min(TennisConfig.tiredMaxBins, Int((end / TennisConfig.tiredBinS).rounded(.up)))
        let strokes = long.map { played in Dictionary(grouping: played.strokes.filter(\.isGround)) { Self.bin($0.stroke.t) } }
        let known = long.map { played in Dictionary(grouping: played.known.map { played.strokes[$0] }.filter(\.isGround)) { Self.bin($0.stroke.t) } }
        return (0..<max(0, count)).map { bin in
            var change: [TiredReport.Sign: PooledSlope] = [:]
            for (sign, each) in samples {
                var pooled = PooledSlope()
                if bin == 0 {
                    (pooled.d, pooled.low, pooled.high, pooled.sessions) = (0, 0, 0, long.count)
                } else {
                    pooled = PooledSlope(each.map { sample in
                        let bins = sample.bins, kept = bins.indices.filter { bins[$0] == 0 || bins[$0] == bin }
                        return SessionSlope(x: kept.map { bins[$0] == 0 ? 0 : 1 }, y: kept.map { sample.y[$0] }, groups: kept.map { sample.strata[$0] })
                    })
                }
                if pooled.sessions >= TennisConfig.askHintSessions { change[sign] = pooled }
            }
            return TiredReport.Bin(minute: bin * Int(TennisConfig.tiredBinS) / 60, strokes: strokes.reduce(0) { $0 + ($1[bin]?.count ?? 0) },
                                   misses: MissCount(known.flatMap { $0[bin] ?? [] }), change: change)
        }
    }

    private static func start(_ bins: [TiredReport.Bin], _ sign: TiredReport.Sign) -> Int? {
        var start: Int?
        for bin in bins.dropFirst().reversed() {
            guard let change = bin.change[sign] else { continue }
            guard sign.isWorse(change) else { break }
            if change.p < TennisConfig.askHint { start = bin.minute }
        }
        return start
    }
}
