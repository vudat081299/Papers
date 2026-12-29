import Foundation

/// An accelerometer that is faster than the one of the recording and hands over its samples in batches.
public protocol FastAccelerometer: Sendable {
    var isSupported: Bool { get }
    /// `onFailure`: no samples will come any more.
    func start(onSamples: @escaping @Sendable ([FastSample]) -> Void, onFailure: @escaping @Sendable (Error) -> Void)
    func stop()
}

/// Keeps the last seconds of the fast samples and cuts out the part around every swing.
struct JoltCatcher {
    /// The ball is hit from 0.25 s before the fastest turn of the wrist to 0.15 s after it, and a little more shows what the force was before and after.
    static let before = 0.35
    static let after = 0.25
    /// A swing is sure 0.8 s after it, and a batch comes once a second.
    static let kept = 6.0

    private var samples: [FastSample] = []
    private var last = -Double.infinity

    /// Samples that do not come after the last one are left out.
    mutating func add(_ batch: [FastSample]) {
        for sample in batch where sample.t.isFinite && sample.t > (samples.last?.t ?? -.infinity) { samples.append(sample) }
        guard let newest = samples.last?.t else { return }
        samples.removeFirst(samples.partitioningIndex { $0.t >= newest - Self.kept })
    }

    /// The swings that have all their samples now and were not cut out before. `swings`: in time order; `until`: the ones before it are sure.
    mutating func cut(_ swings: [Double], until: Double) -> [Jolt] {
        guard let newest = samples.last?.t else { return [] }
        var found: [Jolt] = []
        for swing in swings[swings.partitioningIndex { $0 > last }...] {
            guard swing < until, newest >= swing + Self.after else { break }
            last = swing
            let part = samples[samples.partitioningIndex { $0.t >= swing - Self.before }..<samples.partitioningIndex { $0.t > swing + Self.after }]
            if !part.isEmpty { found.append(Jolt(center: swing, samples: Array(part))) }
        }
        return found
    }
}
