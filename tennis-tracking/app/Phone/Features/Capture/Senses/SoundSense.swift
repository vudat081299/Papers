import Foundation
import TennisCore

/// Listens for loud sounds and keeps the last seconds at hand, so that each can be looked at once more.
struct SoundSense {
    /// A shorter break between two pieces of sound is the clock, not the microphone.
    static let longestPause = 0.25
    /// Longer than `HitListener` needs to tell of a sound.
    private static let keptS = 4.0
    /// What is given to the classifier: a little more than the second it looks at.
    private static let clipS = 1.1
    /// By then the classifier has failed.
    static let patience = 3.0

    private var ear: HitListener?
    private var rate = 0.0
    private var recent: [Float] = []
    /// Of the sound without a break: where it began, and where it has got to.
    private var start = 0.0
    private var end = -Double.infinity
    /// Told, but not judged yet.
    private var open: [HitListener.Hit] = []

    var level: Double? { ear?.level }

    /// Everything loud in here was told and judged. `nil` before the first second.
    var heard: ClosedRange<Double>? {
        guard let until = ear?.heardUntil else { return nil }
        let known = min(until, open.first?.t ?? until)
        return known > start ? start...known : nil
    }

    /// Returns the new loud sounds, to be judged.
    mutating func hear(_ samples: [Float], rate: Double, at time: Double, _ options: CaptureOptions) -> [HitListener.Hit] {
        // A microphone taken away by the system delivers nothing but zeros. That is no quiet court.
        guard samples.contains(where: { $0 != 0 }) else { return [] }
        // The ear goes by time: after the clock has jumped back, as after a session in which the phone slept, it would hear nothing until it has caught up.
        if rate != self.rate || time < end - Self.longestPause {
            self.rate = rate
            ear = HitListener(sampleRate: rate)
        }
        if abs(time - end) > Self.longestPause {
            start = time
            recent = []
        }
        end = time + Double(samples.count) / rate
        recent += samples
        recent.removeFirst(max(0, recent.count - Int(Self.keptS * rate)))
        ear?.ratio = options.backgroundRatio
        ear?.minLoudness = options.minLoudness
        let hits = ear?.add(samples, at: time) ?? []
        open += hits
        return hits
    }

    /// The sound around a hit, as far as it is known.
    func clip(around hit: HitListener.Hit) -> (samples: [Float], rate: Double) {
        let until = min(recent.count, recent.count - Int((end - hit.t - Self.clipS / 2) * rate))
        return (Array(recent[max(0, until - Int(Self.clipS * rate))..<max(0, until)]), rate)
    }

    /// `false` when it was given up already.
    mutating func close(_ hit: HitListener.Hit) -> Bool {
        guard let index = open.firstIndex(of: hit) else { return false }
        open.remove(at: index)
        return true
    }

    /// The ones that waited too long for their verdict.
    func overdue() -> [HitListener.Hit] { open.filter { end - $0.t > Self.patience } }
}
