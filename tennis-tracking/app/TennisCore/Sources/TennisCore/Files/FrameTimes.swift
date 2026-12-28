import Foundation

public enum FrameTimesError: Error, Equatable, Sendable {
    case notAFrameTimesFile
    case unsupportedVersion(Int)
    case countMismatch(expected: Int, found: Int)
}

/// `frames.tfrm`: the host time of every frame written to the video.
public enum FrameTimes {
    public static let headerSize = 16
    private static let magic = Data("TFRM".utf8)

    public static func encode(_ times: [Double]) -> Data {
        var data = header(count: times.count)
        data.reserveCapacity(headerSize + times.count * 8)
        for time in times { data.appendInteger(time.bitPattern) }
        return data
    }

    /// Start of a file that is appended to while recording; `count` stays 0 until the file is closed.
    public static func header(count: Int) -> Data {
        var data = magic
        data.appendInteger(UInt16(1))
        data.appendInteger(UInt16(0))
        data.appendInteger(UInt64(count))
        return data
    }

    public static func decode(_ data: Data) throws -> [Double] {
        guard data.count >= headerSize, data.prefix(4) == magic else { throw FrameTimesError.notAFrameTimesFile }
        return try data.withUnsafeBytes { raw in
            let version: UInt16 = integer(raw, 4)
            guard version == 1 else { throw FrameTimesError.unsupportedVersion(Int(version)) }
            let stored: UInt64 = integer(raw, 8)
            let found = (raw.count - headerSize) / 8
            guard stored == 0 || (stored == UInt64(found) && (raw.count - headerSize) % 8 == 0) else {
                throw FrameTimesError.countMismatch(expected: Int(clamping: stored), found: found)
            }
            return (0..<found).map { Double(bitPattern: integer(raw, headerSize + $0 * 8)) }
        }
    }
}
