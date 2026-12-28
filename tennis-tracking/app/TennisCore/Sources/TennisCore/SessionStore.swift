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

/// Session folders under one root. `name` in `read` and `write` is relative to the session folder,
/// for example `SessionStore.File.manifest`.
public struct SessionStore: Sendable {
    public enum File {
        public static let session = "session.json"
        public static let manifest = "motion/manifest.json"
        public static let video = "video.mov"
        public static let frames = "frames.tfrm"
        public static let calibration = "calibration.json"
        public static let sync = "sync.json"
        public static let strokes = "strokes.json"
        public static let labels = "labels.json"
        public static let outcomes = "outcomes.json"
        public static let positions = "positions.json"
        public static let blocks = "blocks.json"
        public static func chunk(_ index: Int) -> String { "motion/" + MotionFile.fileName(index) }
    }

    public let root: URL

    public init(root: URL) { self.root = root }

    public func directory(_ id: String) -> URL { root.appendingPathComponent(id, isDirectory: true) }

    public func url(_ name: String, session: String) -> URL { directory(session).appendingPathComponent(name) }

    /// Newest first. Folders without a readable `session.json` are left out.
    public func list() throws -> [SessionInfo] {
        guard FileManager.default.fileExists(atPath: root.path) else { return [] }
        return try FileManager.default.contentsOfDirectory(atPath: root.path)
            .compactMap { try? TennisJSON.read(SessionInfo.self, from: url(File.session, session: $0)) }
            .sorted { ($0.startedAt, $0.sessionID) > ($1.startedAt, $1.sessionID) }
    }

    /// `nil` when the file does not exist; throws when it exists but cannot be read.
    public func read<T: Decodable>(_ type: T.Type, _ name: String, session: String) throws -> T? {
        try TennisJSON.readIfPresent(type, from: url(name, session: session))
    }

    public func write<T: Encodable>(_ value: T, _ name: String, session: String) throws {
        let file = url(name, session: session)
        try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        try TennisJSON.write(value, to: file)
    }

    /// Every chunk in order; empty when there is none. Throws when a finished chunk is damaged.
    public func motion(session: String) throws -> [MotionSample] {
        let folder = MotionChunkWriter.folder(in: directory(session))
        guard FileManager.default.fileExists(atPath: folder.path) else { return [] }
        var samples: [MotionSample] = []
        for file in try MotionChunkWriter.chunkFiles(in: folder) {
            samples += try MotionFile.decode(Data(contentsOf: folder.appendingPathComponent(file.name)))
        }
        return samples
    }

    public func delete(session: String) throws {
        // An empty id would point at the root and take every session with it.
        guard !session.isEmpty, !session.contains("/"), session != ".", session != ".." else {
            throw CocoaError(.fileNoSuchFile)
        }
        let folder = directory(session)
        guard FileManager.default.fileExists(atPath: folder.path) else { return }
        try FileManager.default.removeItem(at: folder)
    }
}
