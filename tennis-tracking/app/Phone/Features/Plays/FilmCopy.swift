@preconcurrency import AVFoundation
import TennisCore

/// Copies the compressed pictures of one or more parts of a film into one new film, with their sound, and reads it back.
/// Every later number rests on the time of each picture, so one that does not fit its list ends the work.
struct FilmCopy: Sendable {
    enum Failure: Error { case unreadable, timesDoNotFit, noRoom, stuck }

    /// A third of a picture's length at 60 pictures a second.
    private static let tolerance = 0.005
    /// A film that was cut off ends with its last pictures or their times missing, whichever was saved later. One may be missing at any distance.
    private static let looseEnd = 0.5
    private static let patience = 30.0

    /// The folder of the session.
    let folder: URL
    /// In the order they were filmed.
    var parts = [1]
    /// On the clock of the frames; `nil`: everything.
    var keep: [ClosedRange<Double>]?

    /// Leaves the new film in `place`, not yet marked as ready.
    func make(in place: ShortFilm, progress: @Sendable (Double) -> Void) async throws {
        let kept = try await copy(to: place) { progress($0 * 0.8) }
        try await check(place.video, times: kept) { progress(0.8 + $0 * 0.2) }
    }

    // MARK: Copying

    /// Returns the times of the pictures in the new film.
    private func copy(to place: ShortFilm, progress: @Sendable (Double) -> Void) async throws -> [Double] {
        let lists = parts.map { (video: VideoParts.video($0, in: folder), times: VideoParts.times($0, in: folder)) }
        var hasSound = false
        for list in lists where !hasSound { hasSound = try await FilmSource.hasSound(list.video) }
        let film = try EncodedFilm(film: place.video, frames: place.frames, queue: DispatchQueue(label: "film.copy"), hasSound: hasSound)
        var waiting = WaitingFilm<CMSampleBuffer>(maxSeconds: .infinity, maxBytes: .max)
        let total = max(1, lists.reduce(0) { $0 + $1.times.count })
        var copied = 0
        for list in lists {
            try await copy(list.video, list.times, into: &waiting, film) { progress(Double(copied + $0) / Double(total)) }
            copied += list.times.count
        }
        try await hand(waiting.settle(isOver: true, verdict), to: film)
        try await withCheckedThrowingContinuation { (done: CheckedContinuation<Void, Error>) in
            film.finish { error in if let error { done.resume(throwing: error) } else { done.resume() } }
        }
        return film.times
    }

    /// `progress`: pictures copied.
    private func copy(_ url: URL, _ times: [Double], into waiting: inout WaitingFilm<CMSampleBuffer>, _ film: EncodedFilm,
                      progress: (Int) -> Void) async throws {
        guard let first = times.first, let last = times.last else { throw Failure.unreadable }
        let source = try await FilmSource(url)
        var index = 0
        while index < times.count, let picture = source.nextPicture() {
            try Task.checkCancellation()
            guard abs(picture.time + first - times[index]) < Self.tolerance, index == 0 || times[index] > times[index - 1],
                  let moved = CompressedSample.moved(picture.sample, to: Self.stamp(times[index])) else { throw Failure.timesDoNotFit }
            takeSound(of: source, until: picture.time, first, into: &waiting)
            let isKey = CompressedSample.isKey(picture.sample)
            waiting.add(frame: moved, at: times[index], isKey: isKey, bytes: 0)
            index += 1
            guard isKey else { continue }
            try await hand(waiting.settle(verdict), to: film)
            progress(index)
        }
        try source.checkEnd()
        guard index > 0, index >= times.count - 1 || last - times[index - 1] < Self.looseEnd else { throw Failure.timesDoNotFit }
        takeSound(of: source, until: .infinity, first, into: &waiting)
    }

    /// As fine as the camera's, so that a time comes back as it was.
    private static func stamp(_ time: Double) -> CMTime { CMTime(seconds: time, preferredTimescale: 1_000_000_000) }

    private func verdict(_ group: ClosedRange<Double>) -> FilmVerdict { keep.map { $0.contains { $0.overlaps(group) } } ?? true ? .keep : .drop }

    private func takeSound(of source: FilmSource, until time: Double, _ first: Double, into waiting: inout WaitingFilm<CMSampleBuffer>) {
        while let sound = source.nextSound(until: time) {
            let host = sound.time + first
            if let moved = CompressedSample.moved(sound.sample, to: Self.stamp(host)) { waiting.add(sound: moved, at: host) }
        }
    }

    private func hand(_ ready: WaitingFilm<CMSampleBuffer>.Ready, to film: EncodedFilm) async throws {
        try film.append(frames: ready.frames, sound: ready.sound)
        let deadline = Date().addingTimeInterval(Self.patience)
        while film.isBehind {
            guard Date() < deadline else { throw Failure.stuck }
            try await Task.sleep(for: .milliseconds(5))
            try film.write()
        }
    }

    // MARK: Reading back

    private func check(_ url: URL, times: [Double], progress: @Sendable (Double) -> Void) async throws {
        guard let first = times.first else { throw Failure.timesDoNotFit }
        let source = try await FilmSource(url, withSound: false)
        var index = 0
        while let picture = source.nextPicture() {
            try Task.checkCancellation()
            guard index < times.count, abs(picture.time + first - times[index]) < Self.tolerance else { throw Failure.timesDoNotFit }
            index += 1
            if index % 600 == 0 { progress(Double(index) / Double(times.count)) }
        }
        try source.checkEnd()
        guard index == times.count else { throw Failure.timesDoNotFit }
    }
}

enum FilmFormat {
    /// Pictures of two films fit in one track only when a decoder could go on without being set up anew; then the words are the same.
    /// `nil` when the film cannot be opened.
    static func of(_ url: URL) async -> String? {
        guard let track = try? await AVURLAsset(url: url).loadTracks(withMediaType: .video).first,
              let (formats, transform) = try? await track.load(.formatDescriptions, .preferredTransform), let format = formats.first else { return nil }
        let size = CMVideoFormatDescriptionGetDimensions(format)
        let atoms = CMFormatDescriptionGetExtension(format, extensionKey: kCMFormatDescriptionExtension_SampleDescriptionExtensionAtoms) as? [String: Any]
        let setup = ["hvcC", "avcC"].compactMap { (atoms?[$0] as? Data)?.base64EncodedString() }.joined()
        return "\(CMFormatDescriptionGetMediaSubType(format)) \(size.width)x\(size.height) \(transform.a),\(transform.b),\(transform.c),\(transform.d) \(setup)"
    }
}

/// The compressed pictures of a film and its sound, side by side.
private final class FilmSource {
    struct Piece {
        let sample: CMSampleBuffer
        /// Movie seconds.
        let time: Double
    }

    private let reader: AVAssetReader
    private let pictures: AVAssetReaderTrackOutput
    private let sound: AVAssetReaderTrackOutput?
    private var waitingSound: Piece?

    static func hasSound(_ url: URL) async throws -> Bool { try await !AVURLAsset(url: url).loadTracks(withMediaType: .audio).isEmpty }

    init(_ url: URL, withSound: Bool = true) async throws {
        let film = AVURLAsset(url: url, options: [AVURLAssetPreferPreciseDurationAndTimingKey: true])
        guard let video = try await film.loadTracks(withMediaType: .video).first else { throw FilmCopy.Failure.unreadable }
        let audio = withSound ? try await film.loadTracks(withMediaType: .audio).first : nil
        reader = try AVAssetReader(asset: film)
        // No settings: as they lie in the file.
        pictures = AVAssetReaderTrackOutput(track: video, outputSettings: nil)
        sound = audio.map {
            AVAssetReaderTrackOutput(track: $0, outputSettings: [
                AVFormatIDKey: kAudioFormatLinearPCM, AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false,
                AVLinearPCMIsBigEndianKey: false, AVLinearPCMIsNonInterleaved: false,
            ])
        }
        reader.add(pictures)
        if let sound { reader.add(sound) }
        guard reader.startReading() else { throw reader.error ?? FilmCopy.Failure.unreadable }
        waitingSound = sound.flatMap(Self.next)
    }

    deinit { reader.cancelReading() }

    func nextPicture() -> Piece? { Self.next(pictures) }

    /// The next one that begins no later than `time`.
    func nextSound(until time: Double) -> Piece? {
        guard let sound, let piece = waitingSound, piece.time <= time else { return nil }
        waitingSound = Self.next(sound)
        return piece
    }

    func checkEnd() throws { if reader.status == .failed { throw reader.error ?? FilmCopy.Failure.unreadable } }

    private static func next(_ output: AVAssetReaderTrackOutput) -> Piece? {
        while let sample = autoreleasepool(invoking: { output.copyNextSampleBuffer() }) {
            // Some buffers only mark a place in the file.
            guard CMSampleBufferGetNumSamples(sample) > 0 else { continue }
            return Piece(sample: sample, time: CMSampleBufferGetPresentationTimeStamp(sample).seconds)
        }
        return nil
    }
}
