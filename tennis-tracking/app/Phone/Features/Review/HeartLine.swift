import Foundation
import TennisCore

/// The heart rate over a session, with the missed strokes on it.
struct HeartLine: Equatable, Sendable {
    struct Point: Equatable, Sendable {
        /// 0…1 of the session.
        let along: Double
        let bpm: Double
    }

    /// Longer than this without a number, and the line is broken instead of drawn through.
    private static let longestStep = 2 * TennisConfig.heartReachS
    /// Beats a minute. A calm session is not blown up to fill the picture.
    private static let leastRange = 40.0

    let pieces: [[Point]]
    let misses: [Point]
    /// Hit while there was no number near.
    let missesLeftOut: Int
    let highest: Int
    let lowest: Int
    let average: Int
    let minutes: Double

    /// `misses`: minutes from the start of the session. `nil` with too little for a line.
    init?(_ readings: [HeartReading], startT: Double, seconds: Double, misses: [Double]) {
        let readings = readings.filter { $0.t >= startT && $0.t <= startT + seconds }
        guard readings.count > 1, seconds > 0, let high = readings.map(\.bpm).max(), let low = readings.map(\.bpm).min() else { return nil }
        func point(_ t: Double, _ bpm: Int) -> Point { Point(along: (t - startT) / seconds, bpm: Double(bpm)) }
        pieces = readings.indices.reduce(into: [[Point]]()) { pieces, index in
            if index == 0 || readings[index].t - readings[index - 1].t > Self.longestStep { pieces.append([]) }
            pieces[pieces.count - 1].append(point(readings[index].t, readings[index].bpm))
        }
        let places = misses.map { minute in (t: startT + minute * 60, bpm: HeartRate.at(startT + minute * 60, in: readings)) }
        self.misses = places.compactMap { place in place.bpm.map { point(place.t, $0) } }
        missesLeftOut = misses.count - self.misses.count
        (highest, lowest) = (high, low)
        average = Int((Double(readings.reduce(0) { $0 + $1.bpm }) / Double(readings.count)).rounded())
        minutes = seconds / 60
    }

    /// 0 at the bottom of the picture, 1 at the top.
    func height(of bpm: Double) -> Double {
        let range = max(Self.leastRange, Double(highest - lowest))
        let bottom = Double(highest + lowest) / 2 - range / 2
        return (bpm - bottom) / range
    }
}
