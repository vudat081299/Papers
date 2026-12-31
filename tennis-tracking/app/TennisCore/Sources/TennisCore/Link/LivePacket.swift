import Foundation

/// New samples on their way to the iPhone while the session is played (`TLIV`, SPEC section 3). Only to look at: the files bring all of it again.
public struct LivePacket: Equatable, Sendable {
    /// 5 s and some more, about 38 KB.
    public static let maxSamples = 600
    static let headerSize = 48
    private static let magic = Data("TLIV".utf8)
    private static let version: UInt16 = 1

    public var sessionID: String
    /// Unix time minus the clock of the samples.
    public var clockOffset: Double
    public var samples: [MotionSample]
    public var absent: MotionGroups
    /// `nil` before the first reading.
    public var bpm: Int?
    /// Unix time.
    public var sentAt: Double

    public init(sessionID: String, clockOffset: Double, samples: [MotionSample], absent: MotionGroups = [], bpm: Int? = nil,
                sentAt: Double = Date().timeIntervalSince1970) {
        self.sessionID = sessionID; self.clockOffset = clockOffset; self.samples = samples
        self.absent = absent; self.bpm = bpm; self.sentAt = sentAt
    }

    /// `nil` when the session id is not a UUID.
    public static func encode(_ packet: LivePacket) -> Data? {
        guard let id = UUID(uuidString: packet.sessionID) else { return nil }
        var data = Data(capacity: headerSize + packet.samples.count * MotionFile.sampleSize)
        data.append(magic)
        data.appendInteger(version)
        data.appendInteger(UInt16(headerSize))
        withUnsafeBytes(of: id.uuid) { data.append(contentsOf: $0) }
        data.appendInteger(packet.clockOffset.bitPattern)
        data.appendInteger(UInt32(packet.samples.count))
        data.appendInteger(packet.absent.rawValue)
        data.appendInteger(UInt16(clamping: packet.bpm ?? 0))
        data.appendInteger(packet.sentAt.bitPattern)
        data.append(MotionFile.payload(packet.samples, absent: packet.absent))
        return data
    }

    public static func decode(_ data: Data) throws -> LivePacket {
        guard data.count >= headerSize, data.prefix(4) == magic else { throw MotionFileError.notAMotionFile }
        let bytes = [UInt8](data.dropFirst(8).prefix(16))
        let id = UUID(uuid: (bytes[0], bytes[1], bytes[2], bytes[3], bytes[4], bytes[5], bytes[6], bytes[7],
                             bytes[8], bytes[9], bytes[10], bytes[11], bytes[12], bytes[13], bytes[14], bytes[15]))
        var count = 0
        var packet = try data.withUnsafeBytes { raw in
            let version: UInt16 = integer(raw, 4)
            guard version == self.version else { throw MotionFileError.unsupportedVersion(Int(version)) }
            let header: UInt16 = integer(raw, 6)
            let absent = MotionGroups(rawValue: integer(raw, 36))
            guard Int(header) == headerSize, absent.isSubset(of: .all) else { throw MotionFileError.unsupportedLayout }
            count = Int(integer(raw, 32) as UInt32)
            let bpm: UInt16 = integer(raw, 38)
            return LivePacket(sessionID: id.uuidString.lowercased(), clockOffset: Double(bitPattern: integer(raw, 24)), samples: [], absent: absent,
                              bpm: bpm == 0 ? nil : Int(bpm), sentAt: Double(bitPattern: integer(raw, 40)))
        }
        let size = MotionFile.sampleSize(without: packet.absent)
        guard count <= maxSamples, data.count == headerSize + count * size else {
            throw MotionFileError.countMismatch(expected: count, found: (data.count - headerSize) / size)
        }
        packet.samples = MotionFile.samples(in: data, from: headerSize, count: count, absent: packet.absent)
        return packet
    }
}
