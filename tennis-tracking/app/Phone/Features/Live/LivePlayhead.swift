import Foundation

/// Which moment of the wrist to draw now. Samples come in bursts, so the picture runs a little behind the newest one, at an even pace,
/// and only gently faster or slower when the connection changes. All times in seconds; `now` is any steady clock of the iPhone.
struct LivePlayhead: Sendable {
    /// Packets come every 0.2 s; this bridges one that is late.
    static let cushion = 0.3
    static let longest = 2.0
    private static let memory = 5.0
    /// Seconds of delay gained or lost in a second.
    private static let slew = 0.2

    private var lags: [(at: Double, lag: Double)] = []
    private var from = (at: 0.0, delay: 0.0)
    private var target: Double?

    /// The newest sample has just arrived.
    mutating func note(newest t: Double, at now: Double) {
        let lag = now - t
        lags.removeAll { now - $0.at > Self.memory }
        // The two clocks differ by a constant, so only the smallest lag says what a quick packet takes.
        lags.append((now, lag))
        let quickest = lags.map(\.lag).min() ?? lag
        let slowest = lags.map(\.lag).max() ?? lag
        let wanted = min(slowest + Self.cushion, quickest + Self.longest)
        let current = delay(at: now)
        // The first one, or the Watch came back after its clock had stood still.
        from = (now, current.map { abs($0 - wanted) < Self.longest ? $0 : wanted } ?? wanted)
        target = wanted
    }

    /// Time of the Watch at the right edge of the picture; `nil` before the first sample.
    func time(at now: Double) -> Double? { delay(at: now).map { now - $0 } }

    private func delay(at now: Double) -> Double? {
        guard let target else { return nil }
        let step = Self.slew * max(0, now - from.at)
        return target > from.delay ? min(target, from.delay + step) : max(target, from.delay - step)
    }
}
