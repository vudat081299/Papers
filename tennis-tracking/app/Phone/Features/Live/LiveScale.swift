import TennisCore

/// Where a moment and a speed stand on the live curve, as shares of its width and height.
struct LiveScale: Equatable, Sendable {
    static let seconds = 6.0
    /// °/s. Below this the curve does not fill the height, so that a still wrist looks still.
    static let lowestTop = 1200.0

    /// Session time at the right edge.
    let right: Double
    let top: Double

    init(right: Double, top: Double) {
        self.right = right
        self.top = max(top, Self.lowestTop)
    }

    func across(_ t: Double) -> Double { 1 - (right - t) / Self.seconds }
    func up(_ dps: Double) -> Double { min(1, max(0, dps / top)) }
    func contains(_ t: Double) -> Bool { t >= right - Self.seconds && t <= right }

    /// The samples in the picture, cut where some are missing: a line over a hole would be made up.
    func runs(_ samples: [MotionSample]) -> [ArraySlice<MotionSample>] {
        let from = samples.partitioningIndex { $0.t >= right - Self.seconds }
        let to = samples.partitioningIndex { $0.t > right }
        guard from < to else { return [] }
        var runs: [ArraySlice<MotionSample>] = []
        var start = from
        for index in (from + 1)..<max(to, from + 1) where samples[index].t - samples[index - 1].t > TennisConfig.gapSeconds {
            runs.append(samples[start..<index])
            start = index
        }
        runs.append(samples[start..<to])
        return runs
    }
}
