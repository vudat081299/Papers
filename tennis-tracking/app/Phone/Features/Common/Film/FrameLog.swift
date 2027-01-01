import Foundation
import TennisCore

/// `frames.tfrm` while it grows: the host time of every picture in the file beside it.
final class FrameLog {
    private let url: URL
    private let file: FileHandle
    private(set) var times: [Double] = []
    private var unsaved = Data()

    init(_ url: URL) throws {
        self.url = url
        try FrameTimes.header(count: 0).write(to: url)
        file = try FileHandle(forWritingTo: url)
        try file.seekToEnd()
    }

    func append(_ time: Double) throws {
        times.append(time)
        withUnsafeBytes(of: time.bitPattern.littleEndian) { unsaved.append(contentsOf: $0) }
        if unsaved.count >= 8 * 60 { try flush() }
    }

    func flush() throws {
        guard !unsaved.isEmpty else { return }
        try file.write(contentsOf: unsaved)
        unsaved.removeAll(keepingCapacity: true)
    }

    /// With the count in the header the file is complete; before that readers use its length.
    func close() throws {
        try flush()
        try file.close()
        try FrameTimes.encode(times).write(to: url, options: .atomic)
    }
}
