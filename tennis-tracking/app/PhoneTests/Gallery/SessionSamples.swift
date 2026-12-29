import Foundation
import TennisCore
@testable import TennisTracking

/// Made-up numbers for pages that the synthetic sessions cannot fill.
enum SessionSamples {
    static func strokes(_ count: Int, atNet: Int = 0) -> [StrokeItem] {
        (0..<count).map { index in
            let turn = Double(index)
            let place = index < atNet ? Point2(x: 9, y: 3 + turn * 0.6) : Point2(x: -1.2 + 1.6 * sin(turn * 2.3), y: 5.5 + 4 * sin(turn * 1.7) * cos(turn * 0.3))
            let outcome: ShotOutcome? = index % 11 == 0 ? nil : index % 7 == 0 ? .net : index % 4 == 0 ? .out : .in
            return StrokeItem(id: "\(index)", tWatch: turn, tVideo: nil, kind: index % 6 == 5 ? .backhand : .forehand, modelKind: .forehand,
                              peakDPS: 1540 + 260 * sin(turn * 1.7) * cos(turn * 0.31), minute: 48 * turn / Double(count), outcome: outcome,
                              depth: Court.depth(x: place.x), runMPS: 1, place: place, isCorrected: false)
        }
    }

    /// A forehand among `count` others of its session, on the axis of a clip.
    static func swing(among count: Int) -> ClipCurve {
        func curve(_ turn: Double) -> [Int?] {
            let top: Double = 1540 + 260 * sin(turn * 1.7)
            let width: Double = 0.13 + 0.03 * cos(turn * 2.3)
            return (0...100).map { point in
                let time: Double = Double(point - 50) * 0.02
                let back: Double = (time + 0.55 + 0.05 * sin(turn)) / 0.2
                let hit: Double = top * exp(-pow(time / width, 2))
                return Int(hit + 330 * exp(-back * back) + 60)
            }
        }
        let others = (0..<count).map { (index: Int) -> Swing in
            let turn = Double(index)
            return Swing(id: "\(index)", tWatch: turn, peakDPS: 1540 + 260 * sin(turn * 1.7), curve: curve(turn))
        }
        let own = StrokeItem(id: "own", tWatch: Double(count), kind: .forehand, peakDPS: 1790, minute: 1, isCorrected: false)
        let points = curve(0.8).enumerated().map { (index: Int, speed: Int?) -> CurvePoint in
            CurvePoint(time: Double(index - 50) * 0.02, dps: Double(speed ?? 0))
        }
        return ClipCurve(span: -2...2, points: points, strokes: [.init(id: "own", time: 0, kind: .forehand)], subject: "own", peak: 1790, ceiling: 1800,
                         company: SwingCompany(.group(letter: "A", state: .split, count: count + 1, isOnly: false), of: own, snapS: 0, session: others, before: []))
    }

    /// Forty minutes with a break, where the Watch lost the skin for two of them.
    static func heart(misses: [Double]) -> HeartLine? {
        let readings = stride(from: 0.0, to: 2400, by: 5).filter { !(1500..<1620).contains($0) }.map { (second: Double) -> HeartReading in
            let wave: Double = 118 + second / 60 + 22 * sin(second / 95)
            return HeartReading(t: second, bpm: Int(wave) - ((900..<1100).contains(second) ? 24 : 0))
        }
        return HeartLine(readings, startT: 0, seconds: 2400, misses: misses)
    }

    static func comparison(earlier count: Int) -> SessionComparison {
        let day = Date(timeIntervalSince1970: 1_768_000_000)
        let earlier = (0..<count).map { index in
            SessionComparison.Entry(sessionID: "\(index)", date: day.addingTimeInterval(Double(index - count) * 172_800), value: 0.68 + 0.05 * sin(Double(index) * 2), count: 90)
        }
        return SessionComparison(metric: .rate(.forehand), current: .init(sessionID: "now", date: day, value: 0.68, count: 118), earlier: earlier,
                                 verdict: count < TennisConfig.unusualMinHistory ? .notEnough : .usual, usual: count < TennisConfig.unusualMinHistory ? nil : 0.53...0.8)
    }

    /// Eight sessions of one drill. `isWeak`: backhands from one to two metres behind the baseline are missed more. `isOpen`: the last one has no results.
    static func season(isWeak: Bool = true, isOpen: Bool = false) -> [SessionRows] {
        (0..<8).map { day in
            let rows = (0..<96).map { (index: Int) -> ShotRow in
                let kind: StrokeKind = index % 8 == 7 ? .overhead : index % 2 == 0 ? .forehand : .backhand
                let depth = [0.4, 1.5, 0.7, 1.3, 2.4][(index / 2 + day) % 5]
                let odds = isWeak && kind == .backhand && (1..<2).contains(depth) ? 45 : 18 + day
                let isMiss = (index * 37 + day * 53) % 100 < odds
                let speed = (kind == .overhead ? 2100.0 : 1500) + 40 * sin(Double(day) * 2) + 120 * sin(Double(index) * 1.3)
                return ShotRow(eventID: "\(index)", sessionID: "\(day)", kind: kind, swingDPS: speed, runMPS: index % 3 == 0 ? 2.6 : 0, depthM: depth, minute: Double(index) / 2,
                               outcome: isOpen && day == 7 ? nil : isMiss ? .out : .in)
            }
            return SessionRows(info: SessionInfo(sessionID: "\(day)", playerID: "p", racketHand: .right, watchWrist: .right,
                                                 startedAt: "2026-01-\(10 + day)T08:00:00Z", drill: "Đấu tập"), rows: rows)
        }
    }

    /// The strokes of the sessions of each week, the last seven days first.
    static func weeks(_ counts: [[Int]]) -> WeeklyLoad {
        let now = Date(timeIntervalSince1970: 1_768_000_000)
        let sessions = counts.enumerated().flatMap { week, strokes in
            strokes.enumerated().map { (date: now.addingTimeInterval(-86_400 * Double(week * 7 + $0.offset + 1)), strokes: $0.element) }
        }
        return WeeklyLoad(sessions, now: now)
    }
}

extension SessionSamples {
    /// Ninety-two minutes with a play now and then. `isShort`: the rests were left out while filming.
    static func timeline(isShort: Bool = false) -> PlayTimeline {
        var bundle = SessionBundle(info: SessionInfo(sessionID: "plays", playerID: "p", racketHand: .right, watchWrist: .right))
        let hits = (0..<900).map { (index: Int) -> Double in Double(index / 18) * 108 + Double(index % 18) * (2.2 + Double(index / 18 % 3)) + 20 } + [3_355, 4_430]
        let device = DeviceInfo.iPhone(id: "plays", model: nil, os: nil, videoHeight: 1080, frameRate: 60, audioRate: 48_000)
        bundle.film = FilmRecord(device: device, keeps: isShort ? .plays : .all, fromT: 0, toT: 5_520, withoutWatch: true)
        bundle.work.clock = ClockAnchor(unix: 1_768_000_000, uptime: 0)
        let times = stride(from: 0.0, through: 5_520, by: 0.25)
        bundle.frames = isShort ? times.filter { time in time < 60 || hits.contains { abs($0 - time) <= 3 } } : Array(times)
        bundle.plays = PlaySearch.file(hits: hits, in: bundle)
        return PlayTimeline(bundle)!
    }
}
