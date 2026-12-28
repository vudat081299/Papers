import Foundation

public enum TennisJSON {
    public static func encode<T: Encodable>(_ value: T) throws -> Data {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes]
        return try encoder.encode(value)
    }

    public static func decode<T: Decodable>(_ type: T.Type, from data: Data) throws -> T {
        try JSONDecoder().decode(type, from: data)
    }

    public static func write<T: Encodable>(_ value: T, to url: URL) throws {
        try encode(value).write(to: url, options: .atomic)
    }

    public static func read<T: Decodable>(_ type: T.Type, from url: URL) throws -> T {
        try decode(type, from: Data(contentsOf: url))
    }

    /// `nil` only when there is no file. One that cannot be read must never pass for an empty one: the next write would erase it.
    public static func readIfPresent<T: Decodable>(_ type: T.Type, from url: URL) throws -> T? {
        FileManager.default.fileExists(atPath: url.path) ? try read(type, from: url) : nil
    }
}
