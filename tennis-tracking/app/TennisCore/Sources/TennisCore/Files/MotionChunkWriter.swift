import Foundation

public enum MotionWriterError: Error, Equatable, Sendable {
    /// The session folder already holds chunks; use `recover` instead of recording over them.
    case alreadyRecorded
    case finished
    /// Chunk files exist but none of them holds a readable sample.
    case nothingReadable
}

/// Writes the motion of one session as 60-second chunks into `<directory>/motion/`, where `directory` is the session folder.
/// Not thread-safe: use it from one serial queue or actor.
public final class MotionChunkWriter {
    public let sessionID: String
    public let sampleRate: Double
    public private(set) var sampleCount = 0
    public private(set) var firstT: Double?
    public private(set) var lastT: Double?
    public private(set) var gaps: [MotionGap] = []
    public private(set) var marks: [Double] = []
    public private(set) var vitals: SessionVitals
    /// Groups the samples of this recording do not have.
    public let absent: MotionGroups
    /// Called right after a chunk is full and closed. Its file does not change any more. The last chunk is not reported:
    /// a start that failed is closed, too, and its few samples must not travel.
    public var onChunkClosed: ((MotionChunkInfo) -> Void)?

    private struct OpenChunk {
        let index: Int
        let handle: FileHandle
        let firstT: Double
        var count = 0
        var crc: UInt32 = 0
    }

    private let folder: URL
    private var open: OpenChunk?
    /// The chunks that no longer grow, in order.
    public private(set) var chunks: [MotionChunkInfo] = []
    private var lastSeq: UInt32 = 0
    private var isFinished = false

    public init(directory: URL, sessionID: String, sampleRate: Double, device: DeviceInfo? = nil, absent: MotionGroups = []) throws {
        self.sessionID = sessionID
        self.sampleRate = sampleRate
        self.absent = absent
        vitals = SessionVitals(device: device)
        folder = Self.folder(in: directory)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        guard try Self.chunkFiles(in: folder).isEmpty else { throw MotionWriterError.alreadyRecorded }
        if device != nil { try vitals.save(in: folder) }
    }

    /// Goes on with a session that already has chunks, after a crash or a Stop: closes what is on disk, then writes new chunks.
    /// The break shows up as a gap when the first new sample arrives.
    /// `device`: as it is now; `nil` keeps the one noted before.
    public init(resuming directory: URL, sessionID: String, sampleRate: Double, device: DeviceInfo? = nil) throws {
        self.sessionID = sessionID
        self.sampleRate = sampleRate
        folder = Self.folder(in: directory)
        // Knows more than the manifest: how far the workout that may still run had counted.
        let noted = SessionVitals.saved(in: folder)
        let manifest = try Self.recover(directory: directory, sessionID: sessionID, sampleRate: sampleRate)
        chunks = manifest.chunks
        gaps = manifest.gaps
        marks = manifest.marks
        vitals = noted ?? SessionVitals(manifest)
        if let device { vitals.use(device) }
        sampleCount = manifest.sampleCount
        if let chunk = manifest.chunks.last {
            firstT = manifest.firstT
            lastT = manifest.lastT
            let data = try Data(contentsOf: folder.appendingPathComponent(MotionFile.fileName(chunk.index)))
            lastSeq = try MotionFile.decode(data).last?.seq ?? 0
            absent = try MotionFile.header(of: data).absent
        } else {
            absent = []
        }
        // The manifest says "finished", so it goes; what only it held must be on disk before that.
        try TennisJSON.write(marks, to: Self.marksFile(in: folder))
        try vitals.save(in: folder)
        try FileManager.default.removeItem(at: Self.manifestFile(in: folder))
    }

    /// First free number for a new sample.
    public var nextSeq: UInt32 { sampleCount == 0 ? 0 : lastSeq &+ 1 }

    var closedFiles: [URL] { chunks.map { folder.appendingPathComponent(MotionFile.fileName($0.index)) } }

    deinit { try? open?.handle.close() }

    /// Writes the samples and waits for the disk, so after it returns they survive a crash.
    /// If it throws, the open chunk still ends on a whole sample and `finish()` can still be called.
    public func append(_ samples: [MotionSample]) throws {
        guard !isFinished else { throw MotionWriterError.finished }
        var pending: [MotionSample] = []
        pending.reserveCapacity(samples.count)
        for var sample in samples {
            let previous = pending.last.map { ($0.t, $0.seq) } ?? lastT.map { ($0, lastSeq) }
            // A repeated or backward timestamp cannot be placed on the clock and breaks every later lookup by time.
            guard sample.t.isFinite, previous.map({ sample.t > $0.0 }) ?? true else { continue }
            var gap: MotionGap?
            if let (t, seq) = previous, sample.t - t > TennisConfig.gapSeconds {
                sample.flags |= MotionSample.gapFlag
                gap = MotionGap(afterSeq: seq, seconds: sample.t - t)
            }
            let chunkStart = open?.firstT ?? pending.first?.t
            if let chunkStart, sample.t - chunkStart >= TennisConfig.chunkSeconds {
                try write(pending)
                pending.removeAll(keepingCapacity: true)
                try closeChunk()
            }
            pending.append(sample)
            if let gap { gaps.append(gap) }
        }
        try write(pending)
    }

    public func addMark(_ t: Double) {
        guard !isFinished else { return }
        marks.append(t)
        // Marks reach the manifest only at the end, so keep a copy for `recover`.
        try? TennisJSON.write(marks, to: Self.marksFile(in: folder))
    }

    /// The heart rate at a session time. A reading that does not come after the last one is left out.
    public func addHeart(_ t: Double, bpm: Double) {
        guard !isFinished, vitals.addHeart(t, bpm: bpm) else { return }
        try? vitals.save(in: folder)
    }

    /// Active energy as the workout counts it. A workout that began anew after a break counts from zero again; what was before it stays.
    public func setEnergy(_ kcal: Double) {
        guard !isFinished, vitals.setEnergy(kcal) else { return }
        try? vitals.save(in: folder)
    }

    /// Metres on foot as the workout counts them, with the same rule for a workout that began anew.
    public func setDistance(_ metres: Double) {
        guard !isFinished, vitals.setDistance(metres) else { return }
        try? vitals.save(in: folder)
    }

    /// The fast samples around swings, in a file beside the chunks. A failure leaves the chunks as they are.
    func append(_ jolts: [Jolt]) throws {
        guard !isFinished else { throw MotionWriterError.finished }
        try JoltFile.append(jolts, in: folder)
    }

    public func finish() throws -> MotionManifest {
        guard !isFinished else { throw MotionWriterError.finished }
        onChunkClosed = nil
        try closeChunk()
        var manifest = MotionManifest(sessionID: sessionID, sampleRate: sampleRate, sampleCount: sampleCount,
                                      firstT: firstT ?? 0, lastT: lastT ?? 0,
                                      gaps: gaps.filter { sampleCount > 0 && $0.afterSeq < lastSeq },
                                      marks: marks, chunks: chunks, clockOffset: Self.clockOffset(beside: folder), jolts: JoltFile.close(in: folder))
        vitals.fill(&manifest)
        try TennisJSON.write(manifest, to: Self.manifestFile(in: folder))
        Self.removeNotes(in: folder)
        isFinished = true
        return manifest
    }

    private func write(_ samples: [MotionSample]) throws {
        guard let first = samples.first, let last = samples.last else { return }
        if open == nil { open = try createChunk(firstT: first.t) }
        guard let chunk = open else { return }
        let data = MotionFile.payload(samples, absent: absent)
        do {
            try chunk.handle.write(contentsOf: data)
            try chunk.handle.synchronize()
        } catch {
            // A full disk can leave part of a sample behind; later writes must start on a sample boundary.
            try? chunk.handle.truncate(atOffset: UInt64(bytes(of: chunk)))
            _ = try? chunk.handle.seekToEnd()
            throw error
        }
        open?.count += samples.count
        open?.crc = CRC32.update(chunk.crc, with: data)
        sampleCount += samples.count
        if firstT == nil { firstT = first.t }
        lastT = last.t
        lastSeq = last.seq
    }

    private func bytes(of chunk: OpenChunk) -> Int { MotionFile.headerSize + chunk.count * MotionFile.sampleSize(without: absent) }

    private func createChunk(firstT: Double) throws -> OpenChunk {
        let index = (chunks.last?.index ?? -1) + 1
        let url = folder.appendingPathComponent(MotionFile.fileName(index))
        try MotionFile.header(index: index, count: 0, firstT: 0, crc32: 0, absent: absent).write(to: url)
        let handle = try FileHandle(forUpdating: url)
        try handle.seekToEnd()
        return OpenChunk(index: index, handle: handle, firstT: firstT)
    }

    private func closeChunk() throws {
        guard let chunk = open else { return }
        if chunk.count > 0 {
            try chunk.handle.seek(toOffset: 0)
            try chunk.handle.write(contentsOf: MotionFile.header(index: chunk.index, count: chunk.count,
                                                                 firstT: chunk.firstT, crc32: chunk.crc, absent: absent))
            try chunk.handle.synchronize()
            chunks.append(MotionChunkInfo(index: chunk.index, count: chunk.count, crc32: chunk.crc, bytes: bytes(of: chunk)))
        }
        try chunk.handle.close()
        open = nil
        if chunk.count == 0 {
            try? FileManager.default.removeItem(at: folder.appendingPathComponent(MotionFile.fileName(chunk.index)))
        } else if let closed = chunks.last {
            onChunkClosed?(closed)
        }
    }

    // MARK: - After a crash

    /// Closes the chunk that was open and rebuilds the manifest. Calling it on a finished session changes nothing.
    /// A finished chunk that no longer matches its checksum is renamed to `.corrupt`; the hole it leaves is listed in `gaps`
    /// and the chunks after it are renumbered, because readers expect no index to be missing.
    /// In the open chunk everything from the first sample on whose time does not increase is cut off; a whole copy stays as `.corrupt`.
    public static func recover(directory: URL, sessionID: String, sampleRate: Double) throws -> MotionManifest {
        let folder = folder(in: directory)
        try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        let files = try chunkFiles(in: folder)
        if let manifest = try? TennisJSON.read(MotionManifest.self, from: manifestFile(in: folder)),
           matches(manifest, files: files, folder: folder) {
            return manifest
        }

        var chunks: [MotionChunkInfo] = []
        var gaps: [MotionGap] = []
        var firstT: Double?
        var last: (t: Double, seq: UInt32)?
        var rejected = false
        for file in files {
            let url = folder.appendingPathComponent(file.name)
            let data = try Data(contentsOf: url)
            let found, samples: [MotionSample]
            do {
                found = try data.count < MotionFile.headerSize ? [] : MotionFile.decode(data)
                samples = usable(found, of: data, after: last?.t)
            } catch is MotionFileError {
                rejected = true
                try FileManager.default.moveItem(at: url, to: freeCorruptName(for: url))
                continue
            }
            if samples.count < found.count {
                // A copy, because until the repaired chunk is written this is the only one.
                try FileManager.default.copyItem(at: url, to: freeCorruptName(for: url))
                if samples.isEmpty { rejected = true }
            }
            guard !samples.isEmpty else {
                try FileManager.default.removeItem(at: url)
                continue
            }
            let index = chunks.count
            if let info = try? MotionFile.info(data), info.index == index, file.index == index {
                chunks.append(info)
            } else {
                let closed = MotionFile.encode(samples, chunkIndex: index, absent: try MotionFile.header(of: data).absent)
                try closed.write(to: folder.appendingPathComponent(MotionFile.fileName(index)), options: .atomic)
                if file.index != index { try FileManager.default.removeItem(at: url) }
                chunks.append(try MotionFile.info(closed))
            }
            for sample in samples {
                if let last, sample.t - last.t > TennisConfig.gapSeconds {
                    gaps.append(MotionGap(afterSeq: last.seq, seconds: sample.t - last.t))
                }
                last = (sample.t, sample.seq)
            }
            if firstT == nil { firstT = samples[0].t }
        }
        if chunks.isEmpty && rejected { throw MotionWriterError.nothingReadable }

        let old = try? TennisJSON.read(MotionManifest.self, from: manifestFile(in: folder))
        let marks = (try? TennisJSON.read([Double].self, from: marksFile(in: folder))) ?? old?.marks ?? []
        var manifest = MotionManifest(sessionID: sessionID, sampleRate: sampleRate,
                                      sampleCount: chunks.reduce(0) { $0 + $1.count },
                                      firstT: firstT ?? 0, lastT: last?.t ?? 0, gaps: gaps, marks: marks, chunks: chunks,
                                      clockOffset: clockOffset(beside: folder), jolts: JoltFile.close(in: folder))
        (SessionVitals.saved(in: folder) ?? old.map(SessionVitals.init))?.fill(&manifest)
        try TennisJSON.write(manifest, to: manifestFile(in: folder))
        removeNotes(in: folder)
        return manifest
    }

    /// Time of the newest sample on disk that `recover` keeps, without changing anything.
    public static func lastTime(directory: URL) -> Double? {
        let folder = folder(in: directory)
        return lastTime(of: ((try? chunkFiles(in: folder)) ?? []).map { folder.appendingPathComponent($0.name) }[...])
    }

    /// Reads from the end, and no more than it needs: this runs at every launch, and a session can be hours long.
    private static func lastTime(of files: ArraySlice<URL>) -> Double? {
        guard let file = files.last else { return nil }
        let before = files.dropLast()
        guard let data = try? Data(contentsOf: file), let found = try? MotionFile.decode(data), !found.isEmpty else { return lastTime(of: before) }
        if isClosed(data) { return found.last?.t }
        let start = lastTime(of: before)
        return usable(found, of: data, after: start).last?.t ?? start
    }

    /// The samples of an open chunk up to the first whose time does not increase. After a power cut a file can end in zeros,
    /// and they have no checksum yet that would tell. `data`: the file they come from.
    private static func usable(_ samples: [MotionSample], of data: Data, after start: Double?) -> [MotionSample] {
        guard !isClosed(data) else { return samples }
        var last = start ?? -.infinity
        return Array(samples.prefix { sample in
            guard sample.t > last else { return false }
            last = sample.t
            return true
        })
    }

    private static func isClosed(_ data: Data) -> Bool { (try? MotionFile.header(of: data))?.isClosed ?? false }

    /// Never the name of an earlier one.
    private static func freeCorruptName(for url: URL) -> URL {
        let first = url.appendingPathExtension("corrupt")
        var (name, number) = (first, 0)
        while FileManager.default.fileExists(atPath: name.path) {
            number += 1
            name = URL(fileURLWithPath: first.path + String(number))
        }
        return name
    }

    private static func matches(_ manifest: MotionManifest, files: [(name: String, index: Int)], folder: URL) -> Bool {
        guard manifest.chunks.map(\.index) == files.map(\.index), manifest.jolts == JoltFile.info(in: folder) else { return false }
        return zip(manifest.chunks, files).allSatisfy { chunk, file in
            guard let data = try? Data(contentsOf: folder.appendingPathComponent(file.name)) else { return false }
            return (try? MotionFile.info(data)) == chunk
        }
    }

    static func folder(in directory: URL) -> URL { directory.appendingPathComponent("motion", isDirectory: true) }
    /// The Watch notes its clock in `recording.json` before the first sample.
    private static func clockOffset(beside folder: URL) -> Double? {
        let file = folder.deletingLastPathComponent().appendingPathComponent(RecordingState.fileName)
        return (try? TennisJSON.read(RecordingState.self, from: file))?.clock.offset
    }

    static func manifestFile(in folder: URL) -> URL { folder.appendingPathComponent("manifest.json") }
    private static func marksFile(in folder: URL) -> URL { folder.appendingPathComponent("marks.partial.json") }

    /// What was noted for a crash; the manifest holds it now.
    private static func removeNotes(in folder: URL) {
        for file in [marksFile(in: folder), SessionVitals.file(in: folder)] { try? FileManager.default.removeItem(at: file) }
    }

    static func chunkFiles(in folder: URL) throws -> [(name: String, index: Int)] {
        try FileManager.default.contentsOfDirectory(atPath: folder.path).compactMap { name -> (name: String, index: Int)? in
            guard name.hasPrefix("chunk-"), name.hasSuffix(".tmot"),
                  let index = Int(name.dropFirst(6).dropLast(5)) else { return nil }
            return (name, index)
        }.sorted { $0.index < $1.index }
    }
}
