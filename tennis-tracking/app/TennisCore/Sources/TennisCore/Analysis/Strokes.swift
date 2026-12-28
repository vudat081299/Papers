import Foundation

public enum StrokeDetector {
    /// Indices of the strokes, in time order.
    public static func peaks(t: [Double], dps: [Double]) -> [Int] {
        Peaks.find(t: t, values: dps, minHeight: TennisConfig.strokeThresholdDPS, minSeparation: TennisConfig.strokeMinDistance)
    }
}

/// A tap on Mark points back at the stroke just played.
public enum Marks {
    public static let reach = 10.0

    /// The last stroke before each mark. `marks` and `t` are on the Watch clock.
    public static func strokes(_ marks: [Double], in strokes: [(id: String, t: Double)]) -> Set<String> {
        let sorted = strokes.sorted { $0.t < $1.t }
        return Set(marks.compactMap { mark in
            let next = sorted.partitioningIndex { $0.t > mark }
            guard next > 0, mark - sorted[next - 1].t <= reach else { return nil }
            return sorted[next - 1].id
        })
    }
}

extension RandomAccessCollection where Index == Int {
    /// First index for which `belongs` holds, given that it holds for every later one too.
    @inlinable
    public func partitioningIndex(where belongs: (Element) -> Bool) -> Int {
        var (low, high) = (startIndex, endIndex)
        while low < high {
            let middle = low + (high - low) / 2
            if belongs(self[middle]) { high = middle } else { low = middle + 1 }
        }
        return low
    }
}

enum Peaks {
    /// Same rule as `scipy.signal.find_peaks(height:distance:)`, with the distance measured in seconds.
    static func find(t: [Double], values: [Double], minHeight: Double, minSeparation: Double) -> [Int] {
        precondition(t.count == values.count, "t and values must have the same length")
        let candidates = localMaxima(values).filter { values[$0] >= minHeight }
        return apart(t: candidates.map { t[$0] }, values: candidates.map { values[$0] }, minSeparation: minSeparation).map { candidates[$0] }
    }

    /// Which peaks stay when two of them are too close: the higher one, and of two equal ones the later.
    static func apart(t: [Double], values: [Double], minSeparation: Double) -> [Int] {
        var keep = [Bool](repeating: true, count: t.count)
        for position in t.indices.sorted(by: { (values[$0], $0) > (values[$1], $1) }) where keep[position] {
            var other = position - 1
            while other >= 0, t[position] - t[other] < minSeparation { keep[other] = false; other -= 1 }
            other = position + 1
            while other < t.count, t[other] - t[position] < minSeparation { keep[other] = false; other += 1 }
        }
        return t.indices.filter { keep[$0] }
    }

    /// Strict local maxima; a flat top counts once, at its middle sample. The two ends never count.
    static func localMaxima(_ values: [Double]) -> [Int] {
        var result: [Int] = []
        var i = 1
        while i < values.count - 1 {
            if values[i - 1] < values[i] {
                var end = i + 1
                while end < values.count - 1, values[end] == values[i] { end += 1 }
                if values[end] < values[i] {
                    result.append((i + end - 1) / 2)
                    i = end
                }
            }
            i += 1
        }
        return result
    }
}

/// Strokes from a watch on the wrist without the racket: that wrist has no clear peak of rotation at the hit,
/// so the model is asked every 0.1 s whether a stroke is centred there, and the best moments are kept.
public enum StrokeScanner {
    public static func times(first: Double, last: Double) -> [Double] {
        let start = first + TennisConfig.windowBefore
        let end = last - (Double(TennisConfig.windowSamples - 1) / TennisConfig.windowRate - TennisConfig.windowBefore)
        guard end >= start else { return [] }
        return (0...Int((end - start) / TennisConfig.scanStep)).map { start + Double($0) * TennisConfig.scanStep }
    }

    /// `probabilities[i]` follows `TennisConfig.modelClasses`; `nil` where there was no window.
    public static func pick(times: [Double], probabilities: [[Double]?]) -> [(t: Double, kind: StrokeKind, confidence: Double)] {
        precondition(times.count == probabilities.count, "one row per time")
        guard times.count >= 3 else { return [] }
        let kinds = TennisConfig.modelClasses.count - 1
        let half = TennisConfig.scanSmooth / 2
        let smooth: [[Double]] = times.indices.map { i in
            var sum = [Double](repeating: 0, count: kinds)
            for j in max(0, i - half)...min(times.count - 1, i + half) {
                guard let row = probabilities[j] else { continue }
                for k in 0..<kinds { sum[k] += row[k] }
            }
            return sum.map { $0 / Double(TennisConfig.scanSmooth) }
        }
        let score = smooth.map { $0.reduce(0, +) }
        return Peaks.find(t: times, values: score, minHeight: TennisConfig.scanThreshold, minSeparation: TennisConfig.strokeMinDistance).map { i in
            var best = 0
            for k in 1..<kinds where smooth[i][k] > smooth[i][best] { best = k }
            let kind = TennisConfig.modelClasses[best]
            let share = smooth[i][best] / score[i]
            // Volleys cannot be told apart from this wrist.
            let isNamed = share >= TennisConfig.minConfidence && kind != .forehandVolley && kind != .backhandVolley
            return (times[i], isNamed ? kind : .unknown, share)
        }
    }
}

public enum MotionWindow {
    /// 6 × 90 values, channel first (specific force `x y z` in g, `gyro x y z` in rad/s), or `nil` when the data has a hole.
    ///
    /// Specific force is `−(gravity + userAcceleration)`: Core Motion's sum points the other way. A left racket hand is
    /// mirrored to a right one; a mirror flips one axis of a force and the other two axes of a rotation.
    public static func make(samples: [MotionSample], center: Double, racketHand: Hand) -> [Float]? {
        let mirror: Double = racketHand == .left ? -1 : 1
        let signs = [-mirror, -1, -1, 1, mirror, mirror]
        let n = TennisConfig.windowSamples
        let start = center - TennisConfig.windowBefore
        let times = (0..<n).map { start + Double($0) / TennisConfig.windowRate }
        guard let first = samples.first, let last = samples.last, first.t <= times[0], last.t >= times[n - 1] else {
            return nil
        }
        // Index of the last sample at or before the first instant.
        var low = 0
        var high = samples.count - 1
        while low < high {
            let middle = (low + high + 1) / 2
            if samples[middle].t <= times[0] { low = middle } else { high = middle - 1 }
        }
        var output = [Float](repeating: 0, count: TennisConfig.windowChannels * n)
        var left = low
        for (column, time) in times.enumerated() {
            while left + 1 < samples.count - 1, samples[left + 1].t <= time {
                left += 1
                if samples[left].t - samples[left - 1].t > TennisConfig.gapSeconds { return nil }
            }
            let a = samples[left]
            let b = samples[min(left + 1, samples.count - 1)]
            let span = b.t - a.t
            // Landing exactly on a sample needs nothing from the interval after it.
            if span > TennisConfig.gapSeconds, time > a.t { return nil }
            let weight = span > 0 ? (time - a.t) / span : 0
            for (channel, pair) in zip(channels(a), channels(b)).enumerated() {
                output[channel * n + column] = Float(signs[channel] * (pair.0 + weight * (pair.1 - pair.0)))
            }
        }
        return output
    }

    /// The same window of a player with the other hand.
    public static func mirrored(_ window: [Float]) -> [Float] {
        let signs: [Float] = [-1, 1, 1, 1, -1, -1]
        return window.enumerated().map { signs[$0.offset / TennisConfig.windowSamples] * $0.element }
    }

    private static func channels(_ s: MotionSample) -> [Double] {
        [Double(s.acc.x) + Double(s.gravity.x), Double(s.acc.y) + Double(s.gravity.y), Double(s.acc.z) + Double(s.gravity.z),
         Double(s.gyro.x), Double(s.gyro.y), Double(s.gyro.z)]
    }
}

public enum Classification {
    /// `probabilities` follow `TennisConfig.modelClasses`. Below the minimum confidence the kind is `unknown`.
    public static func kind(probabilities: [Double]) -> (kind: StrokeKind, confidence: Double) {
        guard probabilities.count == TennisConfig.modelClasses.count, probabilities.allSatisfy(\.isFinite),
              let best = probabilities.indices.max(by: { probabilities[$0] < probabilities[$1] }) else {
            return (.unknown, 0)
        }
        let confidence = probabilities[best]
        let kind = TennisConfig.modelClasses[best]
        let isVolley = kind == .forehandVolley || kind == .backhandVolley
        return (confidence < (isVolley ? TennisConfig.minConfidenceVolley : TennisConfig.minConfidence) ? .unknown : kind, confidence)
    }
}

extension StrokeEvent {
    /// A stroke the player added by hand (feature P13): `labels.json` holds only its time and kind,
    /// the swing speed comes from the motion around that time.
    public static func manual(_ label: StrokeLabel, samples: [MotionSample], sync: SyncRecord?) -> StrokeEvent {
        let reach = TennisConfig.swingHalfWindow
        let peak = samples.lazy.filter { abs($0.t - label.tWatch) <= reach }.map(\.gyroDPS).max() ?? 0
        let usable = sync.flatMap { $0.status == .failed ? nil : $0 }
        return StrokeEvent(eventID: label.eventID, tWatch: label.tWatch, tVideo: usable?.toVideo(label.tWatch),
                           peakDPS: peak, kind: label.kind, confidence: 1)
    }
}
