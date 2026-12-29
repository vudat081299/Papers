import Foundation

/// Hears the ball while the film is made, by the rule of `ClapFinder.onsets`, but more easily: a ball it misses is gone for good, and what it
/// keeps too much can still be cut afterwards. What counts as background is the last minute instead of the whole recording. Feed it on a background queue: it looks at the sound once a second.
public struct HitListener: Sendable {
    static let backgroundSeconds = 60.0
    /// Instead of `clapAudioRatio`. Set by simulation, see REPORT.
    static let ratio = 5.0
    /// The clock of the sound may be this far off before it counts as a break.
    static let clockTolerance = 0.02
    /// A rattle without a pause never settles; by then what was heard so far is good enough.
    static let patience = 1.0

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

    public init(sampleRate: Double) {
        self.sampleRate = sampleRate
        sound = SoundEnergy(sampleRate: sampleRate)
    }

    /// `at`: the time of the first of these samples. Returns the hits that are certain now, in time order; they lag by about a second.
    public mutating func add(_ new: [Float], at time: Double) -> [Double] {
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
        peaks.minHeight = ClapFinder.height(over: background, ratio: Self.ratio)
        for energy in waiting {
            peaks.add(t: sound.time(of: frames, from: start), value: energy)
            frames += 1
        }
        waiting.removeAll(keepingCapacity: true)
    }

    private mutating func tell() -> [Double] {
        guard let last = peaks.lastTime, let settled = peaks.settledUntil else { return [] }
        let until = max(settled, last - Self.patience)
        heardUntil = until
        let hits = peaks.times.filter { $0 > lastTold && $0 < until }
        lastTold = hits.last ?? lastTold
        return hits
    }
}
