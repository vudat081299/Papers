import Foundation

/// Where the forearm points around a stroke and which way the back of the hand faces (SPEC section 4, "Cẳng tay").
/// "Ahead" is the way the hand goes in the fast part of the swing: the Watch does not know where the net is.
public enum ForearmPath {
    private typealias Vector = SIMD3<Double>

    /// +1 when the x axis of the Watch points to the hand, −1 to the elbow, 0 when it cannot be told.
    /// Needs the whole session: over it the hand hangs below the elbow, while around a stroke it does not.
    public static func side(_ samples: [MotionSample]) -> Int {
        guard !samples.isEmpty else { return 0 }
        let along = samples.reduce(0) { $0 + force($1).x } / Double(samples.count)
        guard abs(along) >= TennisConfig.armMinHangG else { return 0 }
        return along < 0 ? 1 : -1
    }

    /// Packed; `nil` without every sample of the window, or when the hand hardly goes any level way.
    public static func make(_ samples: [MotionSample], around center: Double, side: Int) -> String? {
        let first = samples.partitioningIndex { $0.t > center - TennisConfig.armWindowS } - 1
        let last = samples.partitioningIndex { $0.t >= center + TennisConfig.armWindowS }
        guard side != 0, first >= 0, last < samples.count, let swing = Swing(samples[first...last], side: Double(side)) else { return nil }

        var aim = swing.hand(at: center + TennisConfig.armAimToS) - swing.hand(at: center + TennisConfig.armAimFromS)
        aim -= dot(aim, swing.up) * swing.up
        let level = length(aim)
        guard level >= TennisConfig.armMinAim else { return nil }
        let ahead = aim / level
        let right = cross(ahead, swing.up)
        func inFrame(_ v: Vector) -> Vector { Vector(dot(v, right), dot(v, ahead), dot(v, swing.up)) }

        let count = Int(((TennisConfig.webArmToS - TennisConfig.webArmFromS) / TennisConfig.webArmStepS).rounded()) + 1
        return pack((0..<count).flatMap { index -> [Double] in
            let time = center + TennisConfig.webArmFromS + Double(index) * TennisConfig.webArmStepS
            return angles(hand: inFrame(swing.hand(at: time)), back: inFrame(swing.back(at: time)))
        })
    }

    /// One signed byte for each angle, 1/256 of a turn, so ±180° is one value; base64. `nil` when one is no number.
    static func pack(_ degrees: [Double]) -> String? {
        let bytes = degrees.compactMap { angle in Int(exactly: (angle / 360 * 256).rounded()).map { UInt8(truncatingIfNeeded: $0) } }
        return bytes.count == degrees.count ? Data(bytes).base64EncodedString() : nil
    }

    /// Azimuth: 0 ahead, + to the left. Elevation: + up. Roll: 0 with the back of the hand turned up as far as the forearm lets it.
    private static func angles(hand: Vector, back: Vector) -> [Double] {
        let hand = hand / length(hand)
        let back = back - dot(back, hand) * hand
        let azimuth = atan2(-hand.x, hand.y)
        let elevation = atan2(hand.z, (hand.x * hand.x + hand.y * hand.y).squareRoot())
        let rest = Vector(sin(azimuth) * sin(elevation), -cos(azimuth) * sin(elevation), cos(elevation))
        let roll = atan2(dot(back, cross(hand, rest)), dot(back, rest))
        return [azimuth, elevation, roll].map { $0 * 180 / .pi }
    }

    /// The Watch through the window, in the frame of its first sample.
    private struct Swing {
        /// Of the samples.
        private var times: [Double] = []
        /// From elbow to hand, and out of the back of the hand.
        private var hands: [Vector] = [], backs: [Vector] = []
        private(set) var up = Vector.zero

        /// `nil` with a hole in the samples, or when they do not tell which way is up.
        init?(_ samples: ArraySlice<MotionSample>, side: Double) {
            var x = Vector(1, 0, 0), y = Vector(0, 1, 0), z = Vector(0, 0, 1)
            var before: MotionSample?
            for sample in samples {
                if let before {
                    let step = sample.t - before.t
                    guard step <= TennisConfig.gapSeconds else { return nil }
                    let turn = (vector(before.gyro) + vector(sample.gyro)) / 2 * step
                    let axes = [Vector(1, 0, 0), Vector(0, 1, 0), Vector(0, 0, 1)].map { turned($0, by: turn) }
                    func carried(_ v: Vector) -> Vector { v.x * x + v.y * y + v.z * z }
                    (x, y, z) = (carried(axes[0]), carried(axes[1]), carried(axes[2]))
                }
                before = sample
                times.append(sample.t); hands.append(side * x); backs.append(z)
                let felt = force(sample)
                up += felt.x * x + felt.y * y + felt.z * z
            }
            // Over the window the speed of the hand changes little, so what is left of the force is gravity.
            let size = length(up) / Double(times.count)
            guard size >= TennisConfig.armMinUpG else { return nil }
            up /= length(up)
        }

        func hand(at time: Double) -> Vector { between(hands, time) }
        func back(at time: Double) -> Vector { between(backs, time) }

        /// Every time asked for lies inside the window.
        private func between(_ values: [Vector], _ time: Double) -> Vector {
            let next = min(max(times.partitioningIndex { $0 >= time }, 1), times.count - 1)
            let weight = (time - times[next - 1]) / (times[next] - times[next - 1])
            return values[next - 1] + weight * (values[next] - values[next - 1])
        }
    }

    // MARK: Vectors

    /// What the Watch feels: at rest it points up.
    private static func force(_ sample: MotionSample) -> Vector { -(vector(sample.gravity) + vector(sample.acc)) }
    private static func vector(_ v: Vec3) -> Vector { Vector(Double(v.x), Double(v.y), Double(v.z)) }
    private static func dot(_ a: Vector, _ b: Vector) -> Double { (a * b).sum() }
    private static func length(_ v: Vector) -> Double { dot(v, v).squareRoot() }
    private static func cross(_ a: Vector, _ b: Vector) -> Vector {
        Vector(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
    }

    /// Rodrigues; the length of `turn` is the angle.
    private static func turned(_ v: Vector, by turn: Vector) -> Vector {
        let angle = length(turn)
        guard angle > 0 else { return v }
        let axis = turn / angle
        return cos(angle) * v + sin(angle) * cross(axis, v) + (1 - cos(angle)) * dot(axis, v) * axis
    }
}
