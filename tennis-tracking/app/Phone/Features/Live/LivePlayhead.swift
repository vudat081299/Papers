import Foundation
import TennisCore

/// Which moment of the wrist to draw now. Samples come in bursts, so the picture runs behind the newest one, at an even pace,
/// and only gently faster or slower when the connection changes. All times in seconds; `now` is any steady clock of the iPhone.
struct LivePlayhead: Sendable {
    /// From the newest sample back to the picture when a packet has just come: until the next one there has to be enough to draw.
    private let cushion: Double
    /// The same at most, when packets come unevenly.
    private let longest: Double
    private let memory: Double
    /// Seconds of delay gained or lost in a second.
    private let slew: Double

    private var lags: [(at: Double, lag: Double)] = []
    private var from = (at: 0.0, delay: 0.0)
    private var target: Double?

    init(every: LiveInterval = .fifth) {
        let seconds = every.seconds
        // The longer ones have half an interval for a packet that is late, and with the way of the packet stay within two intervals.
        (cushion, longest, slew) = every == .fifth ? (0.3, 2, 0.2) : (1.5 * seconds, 2 * seconds - 0.3, 0.1)
        memory = max(5, 4 * seconds)
    }

    /// The newest sample has just arrived.
    mutating func note(newest t: Double, at now: Double) {
        let lag = now - t
        lags.removeAll { now - $0.at > memory }
        lags.append((now, lag))
        let quickest = lags.map(\.lag).min() ?? lag
        let slowest = lags.map(\.lag).max() ?? lag
        let wanted = min(slowest + cushion, quickest + longest)
        let current = delay(at: now)
        // The first one, or the Watch came back after its clock had stood still.
        from = (now, current.map { abs($0 - wanted) < max(2, longest) ? $0 : wanted } ?? wanted)
        target = wanted
    }

    /// Time of the Watch at the right edge of the picture; `nil` before the first sample.
    func time(at now: Double) -> Double? { delay(at: now).map { now - $0 } }

    /// The two clocks differ by a constant, so only the smallest lag says what a quick packet takes.
    var quickest: Double? { lags.map(\.lag).min() }

    /// How much of the delay is not the way of a quick packet. This much can be told without knowing how far the clocks differ.
    func held(at now: Double) -> Double? {
        guard let delay = delay(at: now), let quickest else { return nil }
        return delay - quickest
    }

    private func delay(at now: Double) -> Double? {
        guard let target else { return nil }
        let step = slew * max(0, now - from.at)
        return target > from.delay ? min(target, from.delay + step) : max(target, from.delay - step)
    }
}
