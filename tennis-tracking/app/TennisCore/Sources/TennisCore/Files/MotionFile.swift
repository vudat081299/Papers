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
    public static let sampleSize = 64
    public static let version: UInt16 = 1
    private static let magic = Data("TMOT".utf8)

    public struct Header: Equatable, Sendable {
        public var chunkIndex: Int
        public var count: Int
        public var firstT: Double
        public var crc32: UInt32
        /// Both fields stay 0 until the file is closed.
        public var isClosed: Bool { count > 0 || crc32 != 0 }
    }

    public static func fileName(_ index: Int) -> String {
        let digits = String(index)
        return "chunk-" + String(repeating: "0", count: max(0, 5 - digits.count)) + digits + ".tmot"
    }

    /// A finished file.
    public static func encode(_ samples: [MotionSample], chunkIndex: Int) -> Data {
        let body = payload(samples)
        var data = header(index: chunkIndex, count: samples.count, firstT: samples.first?.t ?? 0,
                          crc32: CRC32.checksum(body))
        data.append(body)
        return data
    }

    public static func decode(_ data: Data) throws -> [MotionSample] {
        let header = try self.header(of: data)
        let body = data.count - headerSize
        let count: Int
        if header.isClosed {
            guard body == header.count * sampleSize else {
                throw MotionFileError.countMismatch(expected: header.count, found: body / sampleSize)
            }
            let found = CRC32.checksum(data.dropFirst(headerSize))
            guard found == header.crc32 else {
                throw MotionFileError.checksumMismatch(expected: header.crc32, found: found)
            }
            count = header.count
        } else {
            count = body / sampleSize
        }
        return data.withUnsafeBytes { raw in
            (0..<count).map { sample(in: raw, at: headerSize + $0 * sampleSize) }
        }
    }

    public static func header(of data: Data) throws -> Header {
        guard data.count >= headerSize, data.prefix(4) == magic else { throw MotionFileError.notAMotionFile }
        return try data.withUnsafeBytes { raw in
            let version: UInt16 = integer(raw, 4)
            guard version == self.version else { throw MotionFileError.unsupportedVersion(Int(version)) }
            let headerBytes: UInt16 = integer(raw, 6)
            let sampleBytes: UInt16 = integer(raw, 8)
            guard Int(headerBytes) == headerSize, Int(sampleBytes) == sampleSize else {
                throw MotionFileError.unsupportedLayout
            }
            return Header(chunkIndex: Int(integer(raw, 12) as UInt32), count: Int(integer(raw, 16) as UInt32),
                          firstT: Double(bitPattern: integer(raw, 20)), crc32: integer(raw, 28))
        }
    }

    /// Checks a finished file completely and describes it the way the manifest does.
    public static func info(_ data: Data) throws -> MotionChunkInfo {
        let header = try self.header(of: data)
        guard header.isClosed else { throw MotionFileError.notClosed }
        let samples = (data.count - headerSize) / sampleSize
        guard data.count == headerSize + header.count * sampleSize else {
            throw MotionFileError.countMismatch(expected: header.count, found: samples)
        }
        let found = CRC32.checksum(data.dropFirst(headerSize))
        guard found == header.crc32 else {
            throw MotionFileError.checksumMismatch(expected: header.crc32, found: found)
        }
        return MotionChunkInfo(index: header.chunkIndex, count: header.count, crc32: found, bytes: data.count)
    }

    static func header(index: Int, count: Int, firstT: Double, crc32: UInt32) -> Data {
        var data = Data(capacity: headerSize)
        data.append(magic)
        data.appendInteger(version)
        data.appendInteger(UInt16(headerSize))
        data.appendInteger(UInt16(sampleSize))
        data.appendInteger(UInt16(0))
        data.appendInteger(UInt32(index))
        data.appendInteger(UInt32(count))
        data.appendInteger(firstT.bitPattern)
        data.appendInteger(crc32)
        return data
    }

    static func payload(_ samples: [MotionSample]) -> Data {
        var data = Data(capacity: samples.count * sampleSize)
        for sample in samples {
            data.appendInteger(sample.t.bitPattern)
            data.appendInteger(sample.seq)
            data.appendInteger(sample.flags)
            for vector in [sample.acc, sample.gyro, sample.gravity, sample.quat] {
                data.appendInteger(vector.x.bitPattern)
                data.appendInteger(vector.y.bitPattern)
                data.appendInteger(vector.z.bitPattern)
            }
        }
        return data
    }

    private static func sample(in raw: UnsafeRawBufferPointer, at offset: Int) -> MotionSample {
        func vector(_ start: Int) -> Vec3 {
            Vec3(x: Float(bitPattern: integer(raw, offset + start)),
                 y: Float(bitPattern: integer(raw, offset + start + 4)),
                 z: Float(bitPattern: integer(raw, offset + start + 8)))
        }
        return MotionSample(t: Double(bitPattern: integer(raw, offset)), seq: integer(raw, offset + 8),
                            flags: integer(raw, offset + 12), acc: vector(16), gyro: vector(28),
                            gravity: vector(40), quat: vector(52))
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
