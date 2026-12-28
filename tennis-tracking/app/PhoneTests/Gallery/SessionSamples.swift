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
            return StrokeItem(id: "\(index)", tWatch: turn, tVideo: nil, kind: index % 6 == 5 ? .backhand : .forehand, modelKind: .forehand, confidence: 1,
                              peakDPS: 1540 + 260 * sin(turn * 1.7) * cos(turn * 0.31), minute: 48 * turn / Double(count), outcome: outcome,
                              depth: Court.depth(x: place.x), runMPS: 1, place: place, isCorrected: false)
        }
    }

    static func comparison(earlier count: Int) -> SessionComparison {
        let day = Date(timeIntervalSince1970: 1_768_000_000)
        let earlier = (0..<count).map { index in
            SessionComparison.Entry(sessionID: "\(index)", date: day.addingTimeInterval(Double(index - count) * 172_800), value: 0.68 + 0.05 * sin(Double(index) * 2), count: 90)
        }
        return SessionComparison(metric: .inRate, current: .init(sessionID: "now", date: day, value: 0.68, count: 118), earlier: earlier,
                                 verdict: count < TennisConfig.unusualMinHistory ? .notEnough : .usual, usual: count < TennisConfig.unusualMinHistory ? nil : 0.53...0.8)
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
