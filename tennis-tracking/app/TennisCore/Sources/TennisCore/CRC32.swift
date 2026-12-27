import Foundation

/// CRC-32 (IEEE), the same value as zlib's `crc32`.
public enum CRC32 {
    private static let table: [UInt32] = (0..<256).map { index in
        (0..<8).reduce(UInt32(index)) { value, _ in value & 1 == 1 ? 0xEDB8_8320 ^ (value >> 1) : value >> 1 }
    }

    public static func checksum(_ data: Data) -> UInt32 { update(0, with: data) }

    /// Extends a finished checksum with more bytes, so a growing file never has to be read again.
    public static func update(_ checksum: UInt32, with data: Data) -> UInt32 {
        var crc = ~checksum
        table.withUnsafeBufferPointer { table in
            data.withUnsafeBytes { bytes in
                for byte in bytes { crc = table[Int((crc ^ UInt32(byte)) & 0xFF)] ^ (crc >> 8) }
            }
        }
        return ~crc
    }
}
