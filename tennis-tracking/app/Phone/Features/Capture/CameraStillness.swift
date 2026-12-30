import Foundation
import TennisCore

/// Does the phone stand still? Told by gravity and by the speed of turning, ten times a second. A turn about the vertical changes no gravity,
/// only its speed gives it away. Both merely raise a doubt; the pictures settle it, see `MoveJudge`. The numbers are assumed, not measured.
struct CameraStillness: Equatable, Sendable {
    /// Gravity this far off is a movement. The heat of the phone alone may shift it by a part of that.
    static let degrees = 0.3
    static let degreesPerSecond = 5.0
    /// Without a sign of movement for so long, the phone stands still.
    static let seconds = 2.0

    private struct Reading: Equatable, Sendable {
        let t: Double
        let gravity: Vec3
    }

    /// The first sign of movement since the pictures last agreed, and the latest one.
    private(set) var firstMotion: Double?
    private(set) var lastMotion: Double?
    /// Degrees between gravity now and when the pictures last agreed.
    private(set) var tilt = 0.0
    private var reference: Vec3?
    private var recent: [Reading] = []

    /// `turning`: degrees a second, about any axis.
    mutating func add(gravity: Vec3, turning: Double, at t: Double) {
        recent.append(Reading(t: t, gravity: gravity))
        recent.removeAll { $0.t < t - Self.seconds }
        let middle = mean
        if turning >= Self.degreesPerSecond || Self.angle(gravity, middle) >= Self.degrees {
            lastMotion = t
            firstMotion = firstMotion ?? t
        }
        guard isCalm(at: t), t - recent[0].t > Self.seconds * 0.8 else { return }
        guard let reference else { return self.reference = middle }
        tilt = Self.angle(reference, middle)
        // Slow enough to give no other sign, like a clamp that sinks.
        if tilt >= Self.degrees { firstMotion = firstMotion ?? t }
    }

    func isCalm(at now: Double) -> Bool { lastMotion.map { now - $0 >= Self.seconds } ?? true }

    /// The doubt is settled up to `time`: how the phone is held now is how it should be.
    mutating func trust(upTo time: Double) {
        if let lastMotion, lastMotion > time {
            firstMotion = time
        } else {
            firstMotion = nil
            if !recent.isEmpty { reference = mean }
            tilt = 0
        }
    }

    /// Nothing is felt for a while; how the phone was held before still counts.
    mutating func pause() { recent = [] }

    private var mean: Vec3 {
        let sum = recent.reduce(Vec3.zero) { Vec3(x: $0.x + $1.gravity.x, y: $0.y + $1.gravity.y, z: $0.z + $1.gravity.z) }
        let count = Float(max(1, recent.count))
        return Vec3(x: sum.x / count, y: sum.y / count, z: sum.z / count)
    }

    private static func angle(_ a: Vec3, _ b: Vec3) -> Double {
        let cross = Vec3(x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x)
        let along = Double(a.x) * Double(b.x) + Double(a.y) * Double(b.y) + Double(a.z) * Double(b.z)
        return atan2(cross.norm, along) * 180 / .pi
    }
}
