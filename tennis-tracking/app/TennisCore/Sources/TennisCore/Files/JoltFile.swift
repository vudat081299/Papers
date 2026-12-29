import Foundation

/// The force on the wrist at one moment, as the accelerometer reads it: gravity and movement together, g.
public struct FastSample: Equatable, Sendable {
    public var t: Double
    public var force: Vec3

    public init(t: Double, force: Vec3) { self.t = t; self.force = force }
}

/// The fast samples around one swing.
public struct Jolt: Equatable, Sendable {
    /// The fastest turn of the wrist, in session time.
    public var center: Double
    /// In time order, never empty.
    public var samples: [FastSample]

    public init(center: Double, samples: [FastSample]) { self.center = center; self.samples = samples }
}

/// The file in the manifest.
public struct JoltFileInfo: Codable, Equatable, Sendable {
    public var count: Int
    /// CRC-32 of the whole file.
    public var crc32: UInt32
    public var bytes: Int

    public init(count: Int, crc32: UInt32, bytes: Int) { self.count = count; self.crc32 = crc32; self.bytes = bytes }
}

/// `motion/jolts.tjlt` (SPEC section 2): one swing after the other, each with its own checksum, so that a file cut off by a crash keeps the whole ones.
public enum JoltFile {
    public static let name = "jolts.tjlt"
    static let version: UInt16 = 1
    static let header: Data = {
        var data = Data("TJLT".utf8)
        data.appendInteger(version)
        data.appendInteger(UInt16(8))
        return data
    }()
    private static let joltHeader = 24, sampleSize = 8
    /// Seconds and g.
    private static let timeUnit = 2e-5, forceUnit = 1.0 / 512

    static func encode(_ jolt: Jolt) -> Data {
        let first = jolt.samples[0].t
        var body = Data(capacity: jolt.samples.count * sampleSize)
        func rounded<T: FixedWidthInteger>(_ value: Double) -> T {
            value.isFinite ? T(min(Double(T.max), max(Double(T.min), value.rounded()))) : 0
        }
        for sample in jolt.samples {
            body.appendInteger(rounded((sample.t - first) / timeUnit) as UInt16)
            for value in [sample.force.x, sample.force.y, sample.force.z] { body.appendInteger(rounded(Double(value) / forceUnit) as Int16) }
        }
        var data = Data(capacity: joltHeader + body.count)
        data.appendInteger(jolt.center.bitPattern)
        data.appendInteger(first.bitPattern)
        data.appendInteger(UInt32(jolt.samples.count))
        data.appendInteger(CRC32.checksum(body))
        return data + body
    }

    /// Everything up to the first swing that is cut off or damaged. Throws when it is no such file.
    public static func decode(_ data: Data) throws -> [Jolt] { try read(data).jolts }

    private static func read(_ data: Data) throws -> (jolts: [Jolt], end: Int) {
        guard data.count >= header.count, data.prefix(4) == header.prefix(4) else { throw MotionFileError.notAMotionFile }
        guard data.prefix(header.count) == header else { throw MotionFileError.unsupportedLayout }
        return data.withUnsafeBytes { raw in
            var jolts: [Jolt] = []
            var start = header.count
            while start + joltHeader <= raw.count {
                let body = start + joltHeader
                // An `Int` has 32 bits on some Watches, and a damaged file can hold any number.
                guard let count = Int(exactly: integer(raw, start + 16) as UInt32), count > 0, count <= (raw.count - body) / sampleSize else { break }
                let end = body + count * sampleSize
                guard CRC32.checksum(Data(raw[body..<end])) == integer(raw, start + 20) else { break }
                let first = Double(bitPattern: integer(raw, start + 8))
                let samples = stride(from: body, to: end, by: sampleSize).map { at -> FastSample in
                    func force(_ axis: Int) -> Float { Float(Double(integer(raw, at + 2 + 2 * axis) as Int16) * forceUnit) }
                    return FastSample(t: first + Double(integer(raw, at) as UInt16) * timeUnit, force: Vec3(x: force(0), y: force(1), z: force(2)))
                }
                jolts.append(Jolt(center: Double(bitPattern: integer(raw, start)), samples: samples))
                start = end
            }
            return (jolts, start)
        }
    }

    /// `nil` for a file that is not whole.
    public static func info(_ data: Data) -> JoltFileInfo? {
        guard let (jolts, end) = try? read(data), end == data.count, !jolts.isEmpty else { return nil }
        return JoltFileInfo(count: jolts.count, crc32: CRC32.checksum(data), bytes: data.count)
    }

    static func info(in folder: URL) -> JoltFileInfo? { (try? Data(contentsOf: folder.appendingPathComponent(name))).flatMap(info) }

    /// Cuts off what a crash or a full disk left unfinished. `nil`, and no file, when nothing whole is left.
    static func close(in folder: URL) -> JoltFileInfo? {
        let url = folder.appendingPathComponent(name)
        guard let data = try? Data(contentsOf: url) else { return nil }
        if let info = info(data) { return info }
        guard let (jolts, end) = try? read(data), !jolts.isEmpty, (try? data.prefix(end).write(to: url, options: .atomic)) != nil else {
            try? FileManager.default.removeItem(at: url)
            return nil
        }
        return info(in: folder)
    }

    /// Goes on at the end of the file, or begins it.
    static func append(_ jolts: [Jolt], in folder: URL) throws {
        guard !jolts.isEmpty else { return }
        let url = folder.appendingPathComponent(name)
        if !FileManager.default.fileExists(atPath: url.path) { try header.write(to: url) }
        let handle = try FileHandle(forWritingTo: url)
        defer { try? handle.close() }
        try handle.seekToEnd()
        try handle.write(contentsOf: jolts.reduce(into: Data()) { $0.append(encode($1)) })
        try handle.synchronize()
    }
}
