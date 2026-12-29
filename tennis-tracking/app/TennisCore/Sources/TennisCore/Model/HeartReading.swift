import Foundation

public struct HeartReading: Codable, Equatable, Sendable {
    /// Session time, on the Watch clock.
    public var t: Double
    public var bpm: Int

    public init(t: Double, bpm: Int) { self.t = t; self.bpm = bpm }
}

public enum HeartRate {
    /// The reading nearest to a stroke, the earlier of two equally near; `nil` when none is within reach. `readings` are in time order.
    public static func at(_ t: Double, in readings: [HeartReading]) -> Int? {
        let next = readings.partitioningIndex { $0.t >= t }
        let nearest = readings[max(0, next - 1)..<min(readings.count, next + 1)].min { abs($0.t - t) < abs($1.t - t) }
        return nearest.flatMap { abs($0.t - t) <= TennisConfig.heartReachS ? $0.bpm : nil }
    }
}
