import TennisCore

/// How well the feet can be placed from where the phone stands. The lower and the further away it is, the more metres one pixel covers.
struct StandingAccuracy: Equatable, Sendable {
    enum Level: Equatable, Sendable { case fine, coarse, poor }

    /// Metres by which half of all places are off at least, forward or back, in the middle of the baseline.
    let depth: Double

    /// Half of all feet are found at least so far off, as a share of the picture's height. Fitted to the 0.15 m measured with one
    /// iPhone behind a corner; from the net nothing has been measured.
    private static let foot = 6.0 / 1080
    /// Simulated from the net: up to a third of the strokes land in the wrong place at `coarse`, up to half at `poor`.
    private static let limits = (fine: 0.25, coarse: 0.4)

    init(depth: Double) { self.depth = depth }

    /// `nil` when the middle of the baseline is not in front of the camera.
    init?(_ record: CalibrationRecord) {
        let middle = Point2(x: 0, y: Court.width / 2)
        guard let map = Homography(m: record.homography), map.isInFront(court: middle) else { return nil }
        let feet = map.toImage(middle)
        let lower = map.toCourt(Point2(x: feet.x, y: feet.y + Self.foot * record.imageHeight))
        depth = abs(lower.x - middle.x)
    }

    var level: Level { depth <= Self.limits.fine ? .fine : depth <= Self.limits.coarse ? .coarse : .poor }

    /// `nil` when there is nothing to warn of.
    var warning: String? {
        let off = "Chỗ đứng lệch chừng \(Format.number(depth, digits: 1)) m"
        switch level {
        case .fine: return nil
        case .coarse: return off + ", nên tới một phần ba số cú có thể nằm sai vùng (sát vạch, 1–2 m, hơn 2 m)."
        case .poor: return off + ", nên tới một nửa số cú có thể nằm sai vùng. Đừng dựa vào vùng đứng của buổi này."
        }
    }
}

extension SessionBundle {
    /// The worst place of the phone that strokes were filmed from; `nil` when all are good enough.
    var standingDoubt: String? {
        let used = events.isEmpty ? calibrations : events.compactMap(\.tVideo).compactMap(calibration(at:))
        return used.compactMap(StandingAccuracy.init).max { $0.depth < $1.depth }?.warning
    }
}
