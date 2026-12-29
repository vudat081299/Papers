import Foundation

/// Counts swings while they are recorded: the fast turns of the racket wrist, by the rule of `StrokeDetector`. A swing is not yet a stroke:
/// a practice swing counts here, too, and only the analysis on the iPhone asks which swings hit a ball.
/// Means nothing on the wrist without the racket, which has no clear peak at the hit.
public struct SwingCounter: Sendable {
    private var peaks = LivePeaks(minHeight: TennisConfig.strokeThresholdDPS, minSeparation: TennisConfig.strokeMinDistance)

    public init() {}

    public mutating func add(_ samples: [MotionSample]) {
        for sample in samples { peaks.add(t: sample.t, value: sample.gyroDPS) }
    }

    /// In session time.
    public var times: [Double] { peaks.times }

    /// No later sample changes the swings before this moment. `nil` before the first sample.
    public var knownUntil: Double? { peaks.settledUntil }

    /// The swings in the chunks of one recording, `nil` when one of them cannot be read.
    static func times(in chunks: [URL]) -> [Double]? {
        var counter = SwingCounter()
        for chunk in chunks {
            guard let data = try? Data(contentsOf: chunk), let samples = try? MotionFile.decode(data) else { return nil }
            counter.add(samples)
        }
        return counter.times
    }
}
