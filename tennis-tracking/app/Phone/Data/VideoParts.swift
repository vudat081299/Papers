import Foundation
import TennisCore

/// A session has one `video.mov`. After a pause, or when the system closed the encoder during play, the film goes on in `video-2.mov`
/// with `frames-2.tfrm`, and so on. Every file keeps true frame times; after Stop the analysis joins them, see `JoinPlan`.
enum VideoParts {
    /// Something is wrong when a session needs more than this.
    static let limit = 100

    static func video(_ part: Int, in folder: URL) -> URL {
        folder.appendingPathComponent(part == 1 ? SessionStore.File.video : "video-\(part).mov")
    }

    static func frames(_ part: Int, in folder: URL) -> URL {
        folder.appendingPathComponent(part == 1 ? SessionStore.File.frames : "frames-\(part).tfrm")
    }

    static func existing(in folder: URL) -> [Int] {
        (1...limit).filter { part in
            [video(part, in: folder), frames(part, in: folder)].contains { FileManager.default.fileExists(atPath: $0.path) }
        }
    }

    /// Those with a film. Frame times alone are what is left of a film the player deleted.
    static func films(in folder: URL) -> [Int] {
        existing(in: folder).filter { FileManager.default.fileExists(atPath: video($0, in: folder).path) }
    }

    /// Never a number in use: a new recording must not replace an old one.
    static func next(in folder: URL) -> Int? {
        let next = (existing(in: folder).last ?? 0) + 1
        return next <= limit ? next : nil
    }

    static func bytes(_ part: Int, in folder: URL) -> Int64 {
        (try? FileManager.default.attributesOfItem(atPath: video(part, in: folder).path)[.size] as? NSNumber)?.int64Value ?? 0
    }

    static func times(_ part: Int, in folder: URL) -> [Double] {
        (try? Data(contentsOf: frames(part, in: folder))).flatMap { try? FrameTimes.decode($0) } ?? []
    }

    /// A file that was cut off lacks its last seconds, and the frame times must not promise them.
    static func trim(_ part: Int, in folder: URL, toSeconds seconds: Double) throws {
        let all = times(part, in: folder)
        guard let first = all.first else { return }
        try FrameTimes.encode(all.filter { $0 - first < seconds }).write(to: frames(part, in: folder), options: .atomic)
    }

    /// After a recording that was not closed: frame times end where each film can be played. `seconds`: how long that is.
    static func repair(in folder: URL, seconds: (URL) async throws -> Double) async {
        for part in films(in: folder) { await cut(part, in: folder, seconds: seconds) }
    }

    /// For a film that was not closed: frame times past its playable end are taken out. One that cannot be read now may be readable later,
    /// so its times stay as they are.
    static func cut(_ part: Int, in folder: URL, seconds: (URL) async throws -> Double) async {
        let film = video(part, in: folder)
        guard FileManager.default.fileExists(atPath: film.path) else { return }
        do {
            try trim(part, in: folder, toSeconds: try await seconds(film))
        } catch {
            Log.fail(.writer, "read the end of part \(part)", error)
        }
    }

    static func remove(_ part: Int, in folder: URL, step: () throws -> Void = {}) throws {
        for file in [video(part, in: folder), frames(part, in: folder)] where FileManager.default.fileExists(atPath: file.path) {
            try FileManager.default.removeItem(at: file)
            try step()
        }
    }

    // MARK: When the parts stay apart

    /// The part with most pictures, the one that is analysed when the parts cannot be joined.
    static func longest(in folder: URL) -> Int? {
        // The main one among equals.
        films(in: folder).map { (part: $0, frames: times($0, in: folder).count) }.max { ($0.frames, -$0.part) < ($1.frames, -$1.part) }?.part
    }

    /// The names that `promote` still has to change, one move in a line.
    private static func swap(in folder: URL) -> URL { folder.appendingPathComponent("swap") }

    /// Makes one part the main one. The old main one gets a number of its own; the numbers then no longer follow the order of filming.
    /// The app may be closed after any move, and `finishSwap` goes on from there.
    static func promote(_ part: Int, in folder: URL, step: () throws -> Void = {}) throws {
        try finishSwap(in: folder)
        guard part != 1 else { return }
        guard let free = next(in: folder) else { throw CocoaError(.fileWriteFileExists) }
        let moves = [(1, free), (part, 1)].flatMap { from, to in [video, frames].map { ($0(from, folder), $0(to, folder)) } }
            .filter { FileManager.default.fileExists(atPath: $0.0.path) }
        try Data(moves.map { $0.0.lastPathComponent + " " + $0.1.lastPathComponent }.joined(separator: "\n").utf8).write(to: swap(in: folder), options: .atomic)
        try step()
        try finishSwap(in: folder, step: step)
    }

    /// Each move is made only while its target is free, so doing all of them again changes nothing.
    static func finishSwap(in folder: URL, step: () throws -> Void = {}) throws {
        let list = swap(in: folder)
        guard let text = try? String(contentsOf: list, encoding: .utf8) else { return }
        for line in text.split(separator: "\n") {
            let names = line.split(separator: " ").map { folder.appendingPathComponent(String($0)) }
            guard names.count == 2, FileManager.default.fileExists(atPath: names[0].path), !FileManager.default.fileExists(atPath: names[1].path) else { continue }
            try FileManager.default.moveItem(at: names[0], to: names[1])
            try step()
        }
        try FileManager.default.removeItem(at: list)
    }

    /// Files that belong to the iPhone's side of a session beyond the ones of the spec.
    static func extraFiles(in folder: URL) -> [String] {
        ((try? FileManager.default.contentsOfDirectory(atPath: folder.path)) ?? []).filter {
            $0 == SessionLog.fileName || $0.hasPrefix("video-") || $0.hasPrefix("frames-")
        }
    }
}
