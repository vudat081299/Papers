import Foundation

/// The way the wrist goes around a stroke, from the acceleration of the Watch (SPEC section 4, "Đường cổ tay").
/// Metres, seen by somebody who moves along with the player. Zero is where the jolt of the hit begins, y the way the wrist goes
/// just before it, z up, x to the right. Nothing here says where the net is.
public struct WristPath: Equatable, Sendable {
    typealias Vector = SIMD3<Double>

    /// Just before the hit, in degrees. Height: the forearm above the level. Roll: how far the back of the hand is turned about it,
    /// + clockwise seen from the elbow.
    struct Hold: Equatable, Sendable { var height, roll: Double }

    /// Where the face and the top edge of the Watch point just before the hit: unit vectors in the frame of `points`.
    struct Facing: Equatable, Sendable { var face, top: Vector }

    static let count = Int(((TennisConfig.webWristToS - TennisConfig.webWristFromS) / TennisConfig.webWristStepS).rounded()) + 1
    /// The point of the hit.
    static let center = Int((-TennisConfig.webWristFromS / TennisConfig.webWristStepS).rounded())

    var points: [Vector]
    /// How hard the wrist is accelerated, g.
    var pull: [Double]
    var hold: Hold?
    var facing: Facing?

    // MARK: From the samples

    /// +1 when the x axis of the Watch points to the hand, −1 to the elbow, 0 when it cannot be told.
    /// Needs the whole session: over it the hand hangs below the elbow, while around a stroke it does not.
    public static func side(_ samples: [MotionSample]) -> Int {
        guard !samples.isEmpty else { return 0 }
        let along = samples.reduce(0) { $0 + force($1).x } / Double(samples.count)
        guard abs(along) >= TennisConfig.wristMinHangG else { return 0 }
        return along < 0 ? 1 : -1
    }

    /// When the force jumps within one sample: nearly always the ball, but a frame or the ground feels the same.
    /// `nil` when nothing jumps, as when the ball was missed.
    static func snap(_ samples: [MotionSample], around center: Double) -> Double? {
        let first = max(samples.partitioningIndex { $0.t >= center - TennisConfig.snapBeforeS }, 1)
        let end = min(samples.partitioningIndex { $0.t > center + TennisConfig.snapAfterS }, samples.count - 1)
        guard first < end else { return nil }
        let jumps = (first..<end).map { index -> Double in
            let (before, here, after) = (samples[index - 1], samples[index], samples[index + 1])
            guard max(here.t - before.t, after.t - here.t) <= TennisConfig.gapSeconds else { return 0 }
            return length(force(here) - (force(before) + force(after)) / 2)
        }
        guard let largest = jumps.max(), largest >= TennisConfig.snapMinG, let top = jumps.firstIndex(of: largest) else { return nil }
        // The racket rings after the hit, and the ringing can be the larger part.
        let earliest = samples[first + top].t - TennisConfig.snapOnsetS
        return jumps.indices.first { jumps[$0] >= TennisConfig.snapOnset * largest && samples[first + $0].t >= earliest }.map { samples[first + $0].t }
    }

    /// `nil` without every sample of the window, or when the wrist hardly goes any level way into `center`.
    init?(_ samples: [MotionSample], around center: Double, side: Int) {
        let first = samples.partitioningIndex { $0.t > center - TennisConfig.wristWindowS } - 1
        let last = samples.partitioningIndex { $0.t >= center + TennisConfig.wristWindowS }
        guard first >= 0, last < samples.count, let swing = Swing(samples[first...last], center: center) else { return nil }

        let grid = (0..<Self.count).map { TennisConfig.webWristFromS + Double($0) * TennisConfig.webWristStepS }
        let way = grid.map { swing.between(swing.way, $0) }
        let origin = way[Self.center]
        var aim = origin - way[Self.center - Int((TennisConfig.wristAimS / TennisConfig.webWristStepS).rounded())]
        aim -= dot(aim, swing.up) * swing.up
        let level = length(aim)
        guard level >= TennisConfig.wristMinAimM else { return nil }
        let ahead = aim / level
        let right = cross(ahead, swing.up)
        func framed(_ v: Vector) -> Vector { Vector(dot(v, right), dot(v, ahead), dot(v, swing.up)) }
        points = way.map { framed($0 - origin) }
        pull = grid.map(swing.hardest)
        hold = side == 0 ? nil : swing.hold(side: Double(side))
        facing = Facing(face: framed(swing.beforeHit(swing.zs)), top: framed(swing.beforeHit(swing.ys)))
    }

    // MARK: Packed

    /// Four bytes a point: the step from the point before it, three signed bytes, then the pull, one unsigned; base64.
    var packed: String {
        var data = Data(capacity: 4 * points.count)
        var before = points.first.map(Self.units) ?? .zero
        for (point, pull) in zip(points, pull) {
            let here = Self.units(point)
            let step = (here - before).clamped(lowerBound: Vector(repeating: -127), upperBound: Vector(repeating: 127))
            before = here
            for axis in 0..<3 { data.append(UInt8(bitPattern: Int8(step[axis]))) }
            data.append(UInt8(min(255, max(0, (pull / TennisConfig.webWristUnitG).rounded()))))
        }
        return data.base64EncodedString()
    }

    /// `nil` when it is not one of this version. Does not know how the arm was held.
    init?(packed text: String) {
        guard let data = Data(base64Encoded: text), data.count == 4 * Self.count else { return nil }
        let bytes = [UInt8](data)
        var place = Vector.zero
        var places: [Vector] = []
        for start in stride(from: 0, to: bytes.count, by: 4) {
            place += Vector(Double(Int8(bitPattern: bytes[start])), Double(Int8(bitPattern: bytes[start + 1])), Double(Int8(bitPattern: bytes[start + 2])))
            places.append(place)
        }
        points = places.map { ($0 - places[Self.center]) * TennisConfig.webWristUnitM }
        pull = stride(from: 3, to: bytes.count, by: 4).map { Double(bytes[$0]) * TennisConfig.webWristUnitG }
    }

    init(points: [Vector], pull: [Double]) { self.points = points; self.pull = pull }

    private static func units(_ point: Vector) -> Vector { (point / TennisConfig.webWristUnitM).rounded(.toNearestOrAwayFromZero) }

    // MARK: The Watch through the window

    /// In the frame of its first sample; times are seconds from the hit.
    private struct Swing {
        private var times: [Double] = []
        /// The axes of the Watch: along the screen, to its top edge, out of the face.
        private(set) var xs: [Vector] = [], ys: [Vector] = [], zs: [Vector] = []
        private var hard: [Double] = []
        private(set) var way: [Vector] = []
        private(set) var up = Vector.zero

        /// `nil` with a hole in the samples, or when they do not tell which way is up.
        init?(_ samples: ArraySlice<MotionSample>, center: Double) {
            var (x, y, z) = (Vector(1, 0, 0), Vector(0, 1, 0), Vector(0, 0, 1))
            var felt: [Vector] = []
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
                times.append(sample.t - center); xs.append(x); ys.append(y); zs.append(z)
                let own = force(sample)
                felt.append(own.x * x + own.y * y + own.z * z)
            }
            // Over the window the hand ends about as fast as it began, so the mean force is gravity ...
            let mean = felt.reduce(.zero, +) / Double(felt.count)
            let size = length(mean)
            guard size >= TennisConfig.wristMinUpG else { return nil }
            up = mean / size
            let pull = felt.map { $0 - mean }
            hard = pull.map(length)
            // ... and it stays with the player, so its mean speed is the speed of the player: none, for this path.
            var speed = summed(pull.map { $0 * WristPath.gravity })
            let drift = (summed(speed).last ?? .zero) / (times[times.count - 1] - times[0])
            speed = speed.map { $0 - drift }
            way = summed(speed)
        }

        /// The integral up to every sample, by trapezoids.
        private func summed(_ values: [Vector]) -> [Vector] {
            var total = Vector.zero
            return values.indices.map { index in
                if index > 0 { total += (values[index] + values[index - 1]) / 2 * (times[index] - times[index - 1]) }
                return total
            }
        }

        /// Every time asked for lies inside the window.
        func between(_ values: [Vector], _ time: Double) -> Vector {
            let (next, weight) = place(of: time)
            return values[next - 1] + weight * (values[next] - values[next - 1])
        }

        private func place(of time: Double) -> (next: Int, weight: Double) {
            let next = min(max(times.partitioningIndex { $0 >= time }, 1), times.count - 1)
            return (next, (time - times[next - 1]) / (times[next] - times[next - 1]))
        }

        /// A jolt lasts one sample and must not fall between two points.
        func hardest(near time: Double) -> Double {
            let (next, weight) = place(of: time)
            let reach = TennisConfig.webWristReachS
            var result = hard[next - 1] + weight * (hard[next] - hard[next - 1])
            var index = times.partitioningIndex { $0 >= time - reach }
            while index < times.count, times[index] <= time + reach {
                result = max(result, hard[index])
                index += 1
            }
            return result
        }

        func beforeHit(_ axis: [Vector]) -> Vector {
            let found = between(axis, -TennisConfig.wristHoldS)
            return found / length(found)
        }

        func hold(side: Double) -> Hold {
            let (hand, back) = (side * beforeHit(xs), beforeHit(zs))
            return Hold(height: asin(min(1, max(-1, dot(hand, up)))) * 180 / .pi,
                        roll: atan2(dot(back, cross(hand, up)), dot(back, up) - dot(back, hand) * dot(hand, up)) * 180 / .pi)
        }
    }

    private static let gravity = 9.80665
}

/// What is kept of one stroke, in `curves.json` and in the export: six keys beside the others of the stroke. Everything is `nil` without a path.
public struct WristRecord: Codable, Equatable, Sendable {
    /// From the time of the stroke to the jolt. `nil` when there was none: the path is then laid on the fastest turn of the wrist.
    public var snapS: Double?
    public var wrist: String?
    public var heightDeg: Int?
    public var rollDeg: Int?
    /// Where the face and the top edge of the Watch point: right, ahead, up.
    public var face: [Double]?
    public var top: [Double]?

    public init(snapS: Double? = nil, wrist: String? = nil, heightDeg: Int? = nil, rollDeg: Int? = nil, face: [Double]? = nil, top: [Double]? = nil) {
        self.snapS = snapS; self.wrist = wrist; self.heightDeg = heightDeg; self.rollDeg = rollDeg; self.face = face; self.top = top
    }

    /// `side`: from `WristPath.side`. The roll of a left-handed player is mirrored, so that the same way of holding has the same sign.
    public init(_ samples: [MotionSample], around center: Double, side: Int, hand: Hand) {
        let snap = WristPath.snap(samples, around: center)
        guard let path = WristPath(samples, around: snap ?? center, side: side) else { return }
        wrist = path.packed
        guard let snap else { return }
        snapS = WebSession.rounded(snap - center, 1000)
        heightDeg = path.hold.flatMap { SwingCurve.whole($0.height) }
        rollDeg = path.hold.flatMap { SwingCurve.whole(hand == .left ? -$0.roll : $0.roll) }
        face = path.facing.map { Self.hundredths($0.face) }
        top = path.facing.map { Self.hundredths($0.top) }
    }

    private static func hundredths(_ v: WristPath.Vector) -> [Double] { [v.x, v.y, v.z].map { WebSession.rounded($0, 100) } }

    enum CodingKeys: String, CodingKey { case snapS = "snap_s", wrist, heightDeg = "height_deg", rollDeg = "roll_deg", face, top }

    /// Says `null` for what is not known.
    public func encode(to encoder: Encoder) throws {
        var box = encoder.container(keyedBy: CodingKeys.self)
        try box.encode(snapS, forKey: .snapS)
        try box.encode(wrist, forKey: .wrist)
        try box.encode(heightDeg, forKey: .heightDeg)
        try box.encode(rollDeg, forKey: .rollDeg)
        try box.encode(face, forKey: .face)
        try box.encode(top, forKey: .top)
    }
}

// MARK: - Vectors

/// What the Watch feels: at rest it points up.
private func force(_ sample: MotionSample) -> WristPath.Vector { -(vector(sample.gravity) + vector(sample.acc)) }
private func vector(_ v: Vec3) -> WristPath.Vector { .init(Double(v.x), Double(v.y), Double(v.z)) }
private func dot(_ a: WristPath.Vector, _ b: WristPath.Vector) -> Double { (a * b).sum() }
private func length(_ v: WristPath.Vector) -> Double { dot(v, v).squareRoot() }
private func cross(_ a: WristPath.Vector, _ b: WristPath.Vector) -> WristPath.Vector {
    .init(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x)
}

/// Rodrigues; the length of `turn` is the angle.
private func turned(_ v: WristPath.Vector, by turn: WristPath.Vector) -> WristPath.Vector {
    let angle = length(turn)
    guard angle > 0 else { return v }
    let axis = turn / angle
    return cos(angle) * v + sin(angle) * cross(axis, v) + (1 - cos(angle)) * dot(axis, v) * axis
}
