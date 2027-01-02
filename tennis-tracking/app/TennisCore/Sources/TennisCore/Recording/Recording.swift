import Foundation

/// Collects samples on the sensor's queue and hands them to the writer in batches. Appending never touches the disk.
public final class SampleBuffer: @unchecked Sendable {
    private let lock = NSLock()
    private var samples: [MotionSample] = []
    private let firstSeq: UInt32
    private var nextSeq: UInt32
    /// Added to every sensor time, see `ClockAnchor`.
    public let timeShift: Double

    /// A recording that goes on after a crash starts above its last `seq`.
    public init(firstSeq: UInt32 = 0, timeShift: Double = 0) {
        self.firstSeq = firstSeq
        nextSeq = firstSeq
        self.timeShift = timeShift
        samples.reserveCapacity(256)
    }

    /// `quaternion` is (x, y, z, w) with any sign.
    public func append(t: Double, acc: Vec3, gyro: Vec3, gravity: Vec3, quaternion q: (Float, Float, Float, Float)) {
        // Sensor fusion removes a small bias, so a saturated axis reads slightly under the limit.
        let limit = Float(TennisConfig.gyroLimitDPS * 0.99 * .pi / 180)
        let saturated = abs(gyro.x) >= limit || abs(gyro.y) >= limit || abs(gyro.z) >= limit
        let sign: Float = q.3 < 0 ? -1 : 1
        lock.lock()
        defer { lock.unlock() }
        samples.append(MotionSample(t: t + timeShift, seq: nextSeq, flags: saturated ? MotionSample.gyroLimitFlag : 0, acc: acc,
                                    gyro: gyro, gravity: gravity, quat: Vec3(x: sign * q.0, y: sign * q.1, z: sign * q.2)))
        nextSeq &+= 1
    }

    /// Samples received since the start, whether or not they were taken out.
    public var receivedCount: Int { lock.withLock { Int(nextSeq &- firstSeq) } }

    public func drain() -> [MotionSample] {
        lock.withLock {
            let result = samples
            samples.removeAll(keepingCapacity: true)
            return result
        }
    }
}

/// Uptime clocks stand still while a device sleeps and restart with it. Real time does not, so the difference tells how much
/// a clock missed; adding it keeps one straight clock over the whole session, which the match between Watch and video needs.
public struct ClockAnchor: Codable, Equatable, Sendable {
    /// Unix time minus uptime at the start of the session.
    public var offset: Double

    /// Smaller changes are the system correcting its real-time clock.
    static let tolerance = 0.5

    public init(unix: Double, uptime: Double) { offset = unix - uptime }

    /// Seconds to add to the uptime clock now.
    public func shift(unix: Double, uptime: Double) -> Double {
        let missed = unix - uptime - offset
        return missed > Self.tolerance ? missed : 0
    }
}

/// `recording.json` on the Watch: what is needed to go on with the same session after a crash.
public struct RecordingState: Codable, Equatable, Sendable {
    public static let fileName = "recording.json"
    /// After a longer break the player has most likely left the court.
    public static let resumeWithinSeconds = 900.0

    /// `true` until somebody pressed Stop or a reason to stop was shown on the Watch.
    public var isOpen: Bool
    public var clock: ClockAnchor
    /// The player pressed Stop on the wrist. `nil` when not, and in files of older versions.
    public var stoppedByPlayer: Bool?

    public init(isOpen: Bool, clock: ClockAnchor) { self.isOpen = isOpen; self.clock = clock }

    /// The iPhone asks on its own when it loses sight of the Watch. That must not undo the player's Stop.
    public func mayGoOn(byPlayer: Bool) -> Bool { byPlayer || stoppedByPlayer != true }

    /// `lastT`: session time of the last sample on disk, `nil` when there is none.
    public func shouldResume(lastT: Double?, unix: Double) -> Bool {
        guard isOpen, let lastT else { return false }
        return unix - (lastT + clock.offset) < Self.resumeWithinSeconds
    }
}

public struct RecordingProgress: Equatable, Sendable {
    /// Samples safely on disk.
    public var sampleCount = 0
    /// Samples a second over the last few seconds of real time, counted from the first sample. 0 while there are fewer than two.
    public var rateHz = 0.0
    public var gapCount = 0
    /// Total length of the gaps.
    public var gapSeconds = 0.0
    /// Real time since the last batch that held a sample.
    public var secondsWithoutSamples = 0.0
    /// Session time of the first and the last sample on disk, `nil` before there is one.
    public var firstT: Double?
    public var lastT: Double?
    /// Session times of the swings, see `SwingCounter`.
    public var swings: [Double] = []
    /// No swing before this moment is still to come, see `SwingCounter`.
    public var swingsUntil: Double?
    /// `false` when the recording goes on after a break and what was recorded before it is not counted yet, or cannot be read.
    public var knowsAllSwings = true

    public init() {}
}
