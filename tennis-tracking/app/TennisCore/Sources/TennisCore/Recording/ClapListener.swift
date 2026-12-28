/// Follows the three claps while they are made, by the rule of `ClapFinder`. It knows only what the Watch felt;
/// whether both devices have the same claps is found out after the session.
public struct ClapListener: Sendable {
    public struct Rhythm: Equatable, Sendable {
        /// Claps in a row that fit the rhythm so far, up to three.
        public var claps = 0
        /// All three, and nothing can take the last one away any more.
        public var isComplete = false

        public init() {}
    }

    private var peaks = LivePeaks(minHeight: TennisConfig.clapWatchG, minSeparation: TennisConfig.clapMinDistance)
    private var now = 0.0

    public init() {}

    public mutating func add(_ samples: [MotionSample]) {
        for sample in samples { peaks.add(t: sample.t, value: sample.acc.norm) }
        now = samples.last?.t ?? now
    }

    /// Starts again with the newest clap when it does not fit, and with nothing when the next clap can no longer come in time.
    public var rhythm: Rhythm {
        var rhythm = Rhythm()
        let claps = Array(peaks.times.suffix(3))
        guard let latest = claps.last else { return rhythm }
        let gaps = zip(claps.dropFirst(), claps).map { $0 - $1 }
        if gaps.count == 2, TennisConfig.clapShort.contains(gaps[0]), TennisConfig.clapLong.contains(gaps[1]) {
            rhythm.claps = 3
            rhythm.isComplete = now - latest >= TennisConfig.clapMinDistance
        } else if let gap = gaps.last, TennisConfig.clapShort.contains(gap), now - latest <= TennisConfig.clapLong.upperBound {
            rhythm.claps = 2
        } else if now - latest <= TennisConfig.clapShort.upperBound {
            rhythm.claps = 1
        }
        return rhythm
    }
}
