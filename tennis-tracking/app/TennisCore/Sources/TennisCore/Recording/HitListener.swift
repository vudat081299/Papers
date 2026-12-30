import Foundation

/// Hears the ball while the film is made, by the rule of `ClapFinder.onsets`, but more easily: a ball it misses is gone for good, and what it
/// keeps too much can still be cut afterwards. What counts as background is the last minute instead of the whole recording. Feed it on a background queue: it looks at the sound once a second.
public struct HitListener: Sendable {
    public struct Hit: Equatable, Sendable {
        public let t: Double
        /// Of its loudest 5 ms, dB below full scale.
        public let loudness: Double

        public init(t: Double, loudness: Double) { self.t = t; self.loudness = loudness }
    }

    static let backgroundSeconds = 60.0
    /// The clock of the sound may be this far off before it counts as a break.
    static let clockTolerance = 0.02
    /// A rattle without a pause never settles; by then what was heard so far is good enough.
    static let patience = 1.0

    /// How many times the energy of the background a hit has at least. Instead of `clapAudioRatio`; 5 was set by simulation, see REPORT.
    public var ratio: Double
    /// dB below full scale.
    public var minLoudness: Double
    /// Of the last second that was looked at.
    public private(set) var level: Double?

    private let sampleRate: Double
    /// `nil` when the sound is too coarse to hear anything in it.
    private var sound: SoundEnergy?
    /// Since the last break: the time of the first sample, and what came since.
    private var start = 0.0
    private var samples = 0
    private var frames = 0
    private var waiting: [Double] = []
    private var background: [Double] = []
    private var peaks = LivePeaks(minHeight: .infinity, minSeparation: TennisConfig.clapMinDistance)
    private var lastTold = -Double.infinity

    /// Every hit before this moment was returned. `nil` until the first second was heard.
    public private(set) var heardUntil: Double?

    public init(sampleRate: Double, ratio: Double = 5, minLoudness: Double = -.infinity) {
        self.sampleRate = sampleRate
        self.ratio = ratio
        self.minLoudness = minLoudness
        sound = SoundEnergy(sampleRate: sampleRate)
    }

    /// `at`: the time of the first of these samples. Returns the hits that are certain now, in time order; they lag by about a second.
    public mutating func add(_ new: [Float], at time: Double) -> [Hit] {
        guard !new.isEmpty, sound != nil else { return [] }
        if samples > 0, abs(start + Double(samples) / sampleRate - time) > Self.clockTolerance {
            look()
            sound = SoundEnergy(sampleRate: sampleRate)
            (samples, frames) = (0, 0)
        }
        if samples == 0 { start = time }
        samples += new.count
        waiting += sound?.add(new) ?? []
        if Double(waiting.count) * TennisConfig.clapAudioFrame >= 1 { look() }
        return tell()
    }

    private mutating func look() {
        guard !waiting.isEmpty, let sound else { return }
        background += waiting
        background.removeFirst(max(0, background.count - Int(Self.backgroundSeconds / TennisConfig.clapAudioFrame)))
        peaks.minHeight = max(ClapFinder.height(over: background, ratio: ratio), pow(10, minLoudness / 10))
        level = waiting.max().map(Self.loudness)
        for energy in waiting {
            peaks.add(t: sound.time(of: frames, from: start), value: energy)
            frames += 1
        }
        waiting.removeAll(keepingCapacity: true)
    }

    private mutating func tell() -> [Hit] {
        guard let last = peaks.lastTime, let settled = peaks.settledUntil else { return [] }
        let until = max(settled, last - Self.patience)
        heardUntil = until
        let hits = (peaks.settled + peaks.remaining).filter { $0.t > lastTold && $0.t < until }.map { Hit(t: $0.t, loudness: Self.loudness($0.value)) }
        lastTold = hits.last?.t ?? lastTold
        return hits
    }

    private static func loudness(_ energy: Double) -> Double { 10 * log10(max(energy, 1e-12)) }
}
