import Foundation
import TennisCore

/// What the phone hears and sees of the court while it films, what the Watch tells of the swings, and what follows for the pictures that wait.
/// Whatever it cannot be sure of is kept: a part that was left out is gone for good.
struct PlayFilter {
    /// A shorter break between two pieces of sound is the clock, not the microphone.
    static let longestPause = 0.25
    /// By then a look at the picture has failed, and the sound decides alone.
    static let longestLook = 3.0
    /// Then the sound decides without the Watch. As long as `WaitingFilm` allows: a frame that waits for the swings three seconds after it
    /// gets its verdict just before it would be kept without one.
    static let longestWatchSilence = 8.4

    private var gate: PlayGate
    private var ear: HitListener?
    private var rate = 0.0
    private var soundEnd: Double
    /// Kept whatever is heard: blocks of a trial, and stretches without sound.
    private var certain: [ClosedRange<Double>] = []
    private var blockStart: Double?
    /// The picture that is still being looked at.
    private var looking: Double?
    private var hasSeenSomebody = false
    /// `nil` until a Watch tells of swings.
    private var swingsUntil: Double?

    /// `start`: the time of the first picture.
    init(from start: Double) {
        gate = PlayGate(from: start)
        soundEnd = start
    }

    mutating func hear(_ samples: [Float], rate: Double, at time: Double) {
        // A microphone taken away by the system delivers nothing but zeros. That is no quiet court.
        guard samples.contains(where: { $0 != 0 }) else { return }
        if rate != self.rate {
            self.rate = rate
            ear = HitListener(sampleRate: rate)
        }
        if time - soundEnd > Self.longestPause { keep(from: soundEnd, to: time) }
        soundEnd = time + Double(samples.count) / rate
        for hit in ear?.add(samples, at: time) ?? [] { gate.hit(hit.t) }
    }

    mutating func startLook(at time: Double) { looking = time }

    /// `sees`: `nil` when the look failed.
    mutating func endLook(at time: Double, sees: Bool?) {
        if looking == time { looking = nil }
        guard let sees else { return }
        hasSeenSomebody = hasSeenSomebody || sees
        // From a bad angle nobody is ever found; then an empty picture proves nothing.
        if hasSeenSomebody { gate.look(time, sees: sees) }
    }

    /// On the clock of the film. Swings come seconds after the pictures.
    mutating func take(_ swings: RecentSwings) {
        swings.times.forEach { gate.stroke($0) }
        swingsUntil = max(swings.until, swingsUntil ?? swings.until)
    }

    /// A block of a trial runs since `start`; `nil`: it is over at `now`.
    mutating func setBlock(since start: Double?, now: Double) {
        if start == nil, let begun = blockStart { keep(from: begun, to: now) }
        blockStart = start
    }

    /// For a group of pictures shorter than `playBefore`, so its two ends speak for all of it.
    func verdict(_ group: ClosedRange<Double>, now: Double) -> PlayGate.Verdict {
        if let blockStart, group.upperBound >= blockStart - TennisConfig.playBefore { return .keep }
        if certain.contains(where: { $0.overlaps(group) }) { return .keep }
        let heard = heardUntil(now)
        let told = swingsUntil.map { max($0, now - Self.longestWatchSilence) } ?? .infinity
        let ends = [group.lowerBound, group.upperBound].map { gate.verdict($0, heardUntil: heard, strokesUntil: told) }
        if ends.contains(.keep) { return .keep }
        return ends.contains(.wait) ? .wait : .drop
    }

    private func heardUntil(_ now: Double) -> Double {
        let heard = ear?.heardUntil ?? -.infinity
        guard let looking, now - looking < Self.longestLook else { return heard }
        return min(heard, looking)
    }

    private mutating func keep(from: Double, to: Double) {
        certain.removeAll { $0.upperBound < from - 60 }
        certain.append(from - TennisConfig.playBefore ... max(from, to) + TennisConfig.playAfter)
    }
}
