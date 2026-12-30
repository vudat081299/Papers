import Foundation

public struct MotionGap: Codable, Equatable, Sendable {
    /// `seq` of the last sample before the gap.
    public var afterSeq: UInt32
    public var seconds: Double

    public init(afterSeq: UInt32, seconds: Double) { self.afterSeq = afterSeq; self.seconds = seconds }

    enum CodingKeys: String, CodingKey { case afterSeq = "after_seq", seconds }
}

public struct MotionChunkInfo: Codable, Equatable, Sendable {
    public var index: Int
    public var count: Int
    /// CRC-32 of the samples only, the same value as in the chunk header.
    public var crc32: UInt32
    /// Size of the whole file, header included.
    public var bytes: Int

    public init(index: Int, count: Int, crc32: UInt32, bytes: Int) {
        self.index = index; self.count = count; self.crc32 = crc32; self.bytes = bytes
    }
}

public struct MotionManifest: Codable, Equatable, Sendable {
    public var sessionID: String
    /// Rate asked of the sensor; the measured one is `measuredRate`.
    public var sampleRate: Double
    public var sampleCount: Int
    public var firstT: Double
    public var lastT: Double
    public var gaps: [MotionGap]
    public var marks: [Double]
    public var chunks: [MotionChunkInfo]
    /// Unix time minus the sensor clock at the start; missing in recordings of older versions.
    public var clockOffset: Double?
    /// What recorded the samples; missing in recordings of older versions.
    public var device: DeviceInfo?
    /// In time order; `nil` when the device does not measure it.
    public var heart: [HeartReading]?
    /// Active energy of the whole session.
    public var energyKcal: Double?
    /// Metres on foot in the whole session, as Health counts them.
    public var distanceM: Double?
    /// The fast samples around the swings; `nil` when there are none.
    public var jolts: JoltFileInfo?

    public init(sessionID: String, sampleRate: Double, sampleCount: Int, firstT: Double, lastT: Double,
                gaps: [MotionGap], marks: [Double], chunks: [MotionChunkInfo], clockOffset: Double? = nil,
                device: DeviceInfo? = nil, heart: [HeartReading]? = nil, energyKcal: Double? = nil, distanceM: Double? = nil,
                jolts: JoltFileInfo? = nil) {
        self.sessionID = sessionID; self.sampleRate = sampleRate; self.sampleCount = sampleCount
        self.firstT = firstT; self.lastT = lastT; self.gaps = gaps; self.marks = marks; self.chunks = chunks
        self.clockOffset = clockOffset; self.device = device; self.heart = heart; self.energyKcal = energyKcal
        self.distanceM = distanceM; self.jolts = jolts
    }

    public var measuredRate: Double? {
        sampleCount > 1 && lastT > firstT ? Double(sampleCount - 1) / (lastT - firstT) : nil
    }

    /// Samples received over samples expected at `sampleRate` (feature W2 asks for ≥ 0.99).
    public var completeness: Double? {
        guard let rate = measuredRate, sampleRate > 0 else { return nil }
        return min(1, rate / sampleRate)
    }

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id", sampleRate = "sample_rate", sampleCount = "sample_count"
        case firstT = "first_t", lastT = "last_t", gaps, marks, chunks, clockOffset = "clock_offset"
        case device, heart, energyKcal = "energy_kcal", distanceM = "distance_m", jolts
    }
}
