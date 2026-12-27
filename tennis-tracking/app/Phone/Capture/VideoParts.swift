import Foundation
import TennisCore

/// A session has one `video.mov`. Only when the system closed the encoder during play does the film go on in `video-2.mov`
/// with `frames-2.tfrm`, and so on. Every file keeps true frame times; the analysis reads the main one.
enum VideoParts {
    /// Something is wrong when a session needs more than this.
    static let limit = 20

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

    /// Never a number in use: a new recording must not replace an old one.
    static func next(in folder: URL) -> Int? {
        let next = (existing(in: folder).last ?? 0) + 1
        return next <= limit ? next : nil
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

    /// The part with most pictures becomes the main one, because that is the one the app analyses.
    static func promoteLongest(in folder: URL) throws {
        let counts = existing(in: folder).map { (part: $0, frames: times($0, in: folder).count) }
        guard let best = counts.max(by: { $0.frames < $1.frames }), best.part != 1,
              best.frames > counts.first(where: { $0.part == 1 })?.frames ?? 0 else { return }
        for name in [video, frames] {
            let (main, other) = (name(1, folder), name(best.part, folder))
            let aside = main.appendingPathExtension("aside")
            let hasMain = FileManager.default.fileExists(atPath: main.path)
            if hasMain { try FileManager.default.moveItem(at: main, to: aside) }
            try FileManager.default.moveItem(at: other, to: main)
            if hasMain { try FileManager.default.moveItem(at: aside, to: other) }
        }
    }

    /// Files that belong to the iPhone's side of a session beyond the ones of the spec.
    static func extraFiles(in folder: URL) -> [String] {
        ((try? FileManager.default.contentsOfDirectory(atPath: folder.path)) ?? []).filter {
            $0 == SessionLog.fileName || $0.hasPrefix("video-") || $0.hasPrefix("frames-")
        }
    }
}
