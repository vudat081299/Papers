import Foundation

public enum MotionFileError: Error, Equatable, Sendable {
    case notAMotionFile
    case unsupportedVersion(Int)
    case unsupportedLayout
    case countMismatch(expected: Int, found: Int)
    case checksumMismatch(expected: UInt32, found: UInt32)
    /// The file was never closed; only `MotionChunkWriter.recover` may turn it into a finished chunk.
    case notClosed
    case wrongIndex(expected: Int, found: Int)
}

public enum MotionFile {
    public static let headerSize = 32
    /// With every group there.
    public static let sampleSize = 64
    public static let version: UInt16 = 1
    private static let magic = Data("TMOT".utf8)

    public struct Header: Equatable, Sendable {
        public var chunkIndex: Int
        public var count: Int
        public var firstT: Double
        public var crc32: UInt32
        /// Groups the samples of this file do not have.
        public var absent: MotionGroups
        var sampleSize: Int { MotionFile.sampleSize(without: absent) }
        /// Both fields stay 0 until the file is closed.
        public var isClosed: Bool { count > 0 || crc32 != 0 }
    }

    public static func fileName(_ index: Int) -> String {
        let digits = String(index)
        return "chunk-" + String(repeating: "0", count: max(0, 5 - digits.count)) + digits + ".tmot"
    }

    static func sampleSize(without absent: MotionGroups) -> Int { 16 + 12 * (4 - absent.rawValue.nonzeroBitCount) }

    /// A finished file.
    public static func encode(_ samples: [MotionSample], chunkIndex: Int, absent: MotionGroups = []) -> Data {
        let body = payload(samples, absent: absent)
        var data = header(index: chunkIndex, count: samples.count, firstT: samples.first?.t ?? 0,
                          crc32: CRC32.checksum(body), absent: absent)
        data.append(body)
        return data
    }

    public static func decode(_ data: Data) throws -> [MotionSample] {
        let header = try self.header(of: data)
        let body = data.count - headerSize
        if header.isClosed { try check(data, header) }
        return samples(in: data, from: headerSize, count: header.isClosed ? header.count : body / header.sampleSize, absent: header.absent)
    }

    public static func header(of data: Data) throws -> Header {
        guard data.count >= headerSize, data.prefix(4) == magic else { throw MotionFileError.notAMotionFile }
        return try data.withUnsafeBytes { raw in
            let version: UInt16 = integer(raw, 4)
            guard version == self.version else { throw MotionFileError.unsupportedVersion(Int(version)) }
            let headerBytes: UInt16 = integer(raw, 6)
            let sampleBytes: UInt16 = integer(raw, 8)
            let absent = MotionGroups(rawValue: integer(raw, 10))
            guard Int(headerBytes) == headerSize, absent.isSubset(of: .all), Int(sampleBytes) == sampleSize(without: absent) else {
                throw MotionFileError.unsupportedLayout
            }
            // An `Int` has 32 bits on some Watches, and a damaged file can hold any number.
            return Header(chunkIndex: Int(clamping: integer(raw, 12) as UInt32), count: Int(clamping: integer(raw, 16) as UInt32),
                          firstT: Double(bitPattern: integer(raw, 20)), crc32: integer(raw, 28), absent: absent)
        }
    }

    /// Checks a finished file completely and describes it the way the manifest does.
    public static func info(_ data: Data) throws -> MotionChunkInfo {
        let header = try self.header(of: data)
        guard header.isClosed else { throw MotionFileError.notClosed }
        try check(data, header)
        return MotionChunkInfo(index: header.chunkIndex, count: header.count, crc32: header.crc32, bytes: data.count)
    }

    private static func check(_ data: Data, _ header: Header) throws {
        let body = data.count - headerSize
        // Not a product, which may not fit into 32 bits.
        guard header.count == body / header.sampleSize, body % header.sampleSize == 0 else {
            throw MotionFileError.countMismatch(expected: header.count, found: body / header.sampleSize)
        }
        let found = CRC32.checksum(data.dropFirst(headerSize))
        guard found == header.crc32 else { throw MotionFileError.checksumMismatch(expected: header.crc32, found: found) }
    }

    static func header(index: Int, count: Int, firstT: Double, crc32: UInt32, absent: MotionGroups = []) -> Data {
        var data = Data(capacity: headerSize)
        data.append(magic)
        data.appendInteger(version)
        data.appendInteger(UInt16(headerSize))
        data.appendInteger(UInt16(sampleSize(without: absent)))
        data.appendInteger(absent.rawValue)
        data.appendInteger(UInt32(index))
        data.appendInteger(UInt32(count))
        data.appendInteger(firstT.bitPattern)
        data.appendInteger(crc32)
        return data
    }

    static func payload(_ samples: [MotionSample], absent: MotionGroups = []) -> Data {
        var data = Data(capacity: samples.count * sampleSize)
        for sample in samples {
            data.appendInteger(sample.t.bitPattern)
            data.appendInteger(sample.seq)
            data.appendInteger(sample.flags)
            for (group, vector) in [(MotionGroups.acc, sample.acc), (.gyro, sample.gyro), (.gravity, sample.gravity), (.quat, sample.quat)]
            where !absent.contains(group) {
                data.appendInteger(vector.x.bitPattern)
                data.appendInteger(vector.y.bitPattern)
                data.appendInteger(vector.z.bitPattern)
            }
        }
        return data
    }

    /// `data` must hold them all.
    static func samples(in data: Data, from start: Int, count: Int, absent: MotionGroups) -> [MotionSample] {
        let size = sampleSize(without: absent)
        return data.withUnsafeBytes { raw in
            (0..<count).map { index in
                let begin = start + index * size
                var offset = begin + 16
                func next(_ group: MotionGroups) -> Vec3 {
                    guard !absent.contains(group) else { return .zero }
                    defer { offset += 12 }
                    return Vec3(x: Float(bitPattern: integer(raw, offset)), y: Float(bitPattern: integer(raw, offset + 4)),
                                z: Float(bitPattern: integer(raw, offset + 8)))
                }
                // The arguments are read from left to right, the order of the file.
                return MotionSample(t: Double(bitPattern: integer(raw, begin)), seq: integer(raw, begin + 8), flags: integer(raw, begin + 12),
                                    acc: next(.acc), gyro: next(.gyro), gravity: next(.gravity), quat: next(.quat))
            }
        }
    }
}

func integer<T: FixedWidthInteger>(_ raw: UnsafeRawBufferPointer, _ offset: Int) -> T {
    T(littleEndian: raw.loadUnaligned(fromByteOffset: offset, as: T.self))
}

extension Data {
    mutating func appendInteger<T: FixedWidthInteger>(_ value: T) {
        Swift.withUnsafeBytes(of: value.littleEndian) { append(contentsOf: $0) }
    }
}
