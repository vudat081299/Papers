import Foundation

public enum StrokeKind: String, Codable, Sendable, CaseIterable {
    case forehand, backhand
    case forehandVolley = "forehand_volley"
    case backhandVolley = "backhand_volley"
    case overhead, none, unknown
}

public enum ShotOutcome: String, Codable, Sendable, CaseIterable {
    case `in`, net, out, unsure

    /// `nil` for `unsure`: the shot has no usable result.
    public var isMiss: Bool? {
        switch self {
        case .in: return false
        case .net, .out: return true
        case .unsure: return nil
        }
    }
}

public enum Hand: String, Codable, Sendable, CaseIterable { case right, left }

public enum Movement: String, Codable, Sendable { case standing, between, running }

/// JSON form: `[x, y, z]`.
public struct Vec3: Equatable, Sendable, Codable {
    public var x: Float
    public var y: Float
    public var z: Float

    public init(x: Float, y: Float, z: Float) { self.x = x; self.y = y; self.z = z }
    public static let zero = Vec3(x: 0, y: 0, z: 0)

    public var norm: Double {
        let (a, b, c) = (Double(x), Double(y), Double(z))
        return (a * a + b * b + c * c).squareRoot()
    }

    public init(from decoder: Decoder) throws {
        var box = try decoder.unkeyedContainer()
        self.init(x: try box.decode(Float.self), y: try box.decode(Float.self), z: try box.decode(Float.self))
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.unkeyedContainer()
        try box.encode(x); try box.encode(y); try box.encode(z)
    }
}

/// JSON form: `[x, y]`.
public struct Point2: Equatable, Sendable, Codable {
    public var x: Double
    public var y: Double

    public init(x: Double, y: Double) { self.x = x; self.y = y }

    public func distance(to other: Point2) -> Double {
        ((x - other.x) * (x - other.x) + (y - other.y) * (y - other.y)).squareRoot()
    }

    public init(from decoder: Decoder) throws {
        var box = try decoder.unkeyedContainer()
        self.init(x: try box.decode(Double.self), y: try box.decode(Double.self))
    }

    public func encode(to encoder: Encoder) throws {
        var box = encoder.unkeyedContainer()
        try box.encode(x); try box.encode(y)
    }
}

public struct MotionSample: Codable, Equatable, Sendable {
    public static let gapFlag: UInt32 = 1
    public static let gyroLimitFlag: UInt32 = 2

    /// Seconds on the `CMDeviceMotion.timestamp` clock.
    public var t: Double
    public var seq: UInt32
    public var flags: UInt32
    /// Acceleration without gravity, g.
    public var acc: Vec3
    /// Rotation rate, rad/s.
    public var gyro: Vec3
    /// Gravity, g.
    public var gravity: Vec3
    /// Quaternion x, y, z with the sign chosen so that w ≥ 0.
    public var quat: Vec3

    public init(t: Double, seq: UInt32, flags: UInt32 = 0, acc: Vec3, gyro: Vec3, gravity: Vec3, quat: Vec3) {
        self.t = t; self.seq = seq; self.flags = flags
        self.acc = acc; self.gyro = gyro; self.gravity = gravity; self.quat = quat
    }

    public var gyroDPS: Double { gyro.norm * 180 / .pi }
    public var quatW: Double { max(0, 1 - quat.norm * quat.norm).squareRoot() }
}
