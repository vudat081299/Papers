@preconcurrency import AVFoundation
import TennisCore

/// Takes the rests out of a film that is already stored. The short film is made beside the old one, read back, and only then marked as ready;
/// every later number rests on the time of each picture, so one that does not fit its list ends the work and nothing changes.
struct RestRemover: Sendable {
    enum Failure: Error { case unreadable, timesDoNotFit, noRoom, stuck }

    /// A third of a picture's length at 60 pictures a second.
    private static let tolerance = 0.005
    private static let patience = 30.0
    /// The phone must not be full to the brim meanwhile.
    private static let reserveBytes: Int64 = 500_000_000

    /// The folder of the session.
    let folder: URL
    /// On the clock of the frames.
    let keep: [ClosedRange<Double>]
    /// `film.json` as it will be.
    let film: FilmRecord

    func makeShortFilm(progress: @Sendable (Double) -> Void) async throws {
        let place = ShortFilm(session: folder)
        try place.begin()
        do {
            let times = VideoParts.times(1, in: folder)
            let kept = try await copy(times, to: place) { progress($0 * 0.8) }
            try await check(place.video, times: kept) { progress(0.8 + $0 * 0.2) }
            try TennisJSON.write(film, to: place.film)
            try place.markReady()
        } catch {
            place.remove()
            throw error
        }
    }

    // MARK: Copying

    /// Returns the times of the pictures that were kept.
    private func copy(_ times: [Double], to place: ShortFilm, progress: @Sendable (Double) -> Void) async throws -> [Double] {
        guard let first = times.first, let last = times.last else { throw Failure.unreadable }
        try checkRoom(share: keep.reduce(0) { $0 + $1.upperBound - $1.lowerBound } / max(1, last - first))
        let source = try await FilmSource(VideoParts.video(1, in: folder))
        let film = try EncodedFilm(film: place.video, frames: place.frames, queue: DispatchQueue(label: "film.short"), hasSound: source.hasSound)
        var waiting = WaitingFilm<CMSampleBuffer>(maxSeconds: .infinity, maxBytes: .max)
        var index = 0
        while let picture = source.nextPicture() {
            try Task.checkCancellation()
            guard index < times.count, abs(picture.time + first - times[index]) < Self.tolerance, index == 0 || times[index] > times[index - 1],
                  let moved = CompressedSample.moved(picture.sample, to: Self.stamp(times[index])) else { throw Failure.timesDoNotFit }
            takeSound(of: source, until: picture.time, first, into: &waiting)
            let isKey = CompressedSample.isKey(picture.sample)
            waiting.add(frame: moved, at: times[index], isKey: isKey, bytes: 0)
            index += 1
            guard isKey else { continue }
            try await hand(waiting.settle(verdict), to: film)
            progress((times[index - 1] - first) / max(1, last - first))
        }
        try source.checkEnd()
        guard index == times.count else { throw Failure.timesDoNotFit }
        takeSound(of: source, until: .infinity, first, into: &waiting)
        try await hand(waiting.settle(isOver: true, verdict), to: film)
        try await withCheckedThrowingContinuation { (done: CheckedContinuation<Void, Error>) in
            film.finish { error in if let error { done.resume(throwing: error) } else { done.resume() } }
        }
        return film.times
    }

    /// As fine as the camera's, so that a time comes back as it was.
    private static func stamp(_ time: Double) -> CMTime { CMTime(seconds: time, preferredTimescale: 1_000_000_000) }

    private func verdict(_ group: ClosedRange<Double>) -> PlayGate.Verdict { keep.contains { $0.overlaps(group) } ? .keep : .drop }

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

    private func checkRoom(share: Double) throws {
        let size = (try? FileManager.default.attributesOfItem(atPath: VideoParts.video(1, in: folder).path)[.size] as? Int64) ?? 0
        if let free = Device.freeBytes, free < Int64(Double(size) * min(1, share)) + Self.reserveBytes { throw Failure.noRoom }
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

    static func problem(_ error: Error) -> FilmProblem {
        if isDiskFull(error) { return FilmProblem(text: "iPhone không đủ chỗ trống để làm. Video cũ vẫn còn nguyên. Hãy xoá bớt rồi thử lại.") }
        switch error as? Failure {
        case .noRoom: return FilmProblem(text: "App cần thêm chỗ trống để làm video ngắn trước khi bỏ video cũ. Hãy xoá bớt rồi thử lại.")
        case .timesDoNotFit: return FilmProblem(text: "Giờ của từng hình trong video này chưa chắc đúng. Cắt thì số liệu dễ sai, nên app giữ nguyên cả video.", canRetry: false)
        case .unreadable, .stuck, nil: return FilmProblem(text: "Chưa cắt được. Video cũ vẫn còn nguyên; hãy thử lại.")
        }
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
    var hasSound: Bool { sound != nil }

    init(_ url: URL, withSound: Bool = true) async throws {
        let film = AVURLAsset(url: url, options: [AVURLAssetPreferPreciseDurationAndTimingKey: true])
        guard let video = try await film.loadTracks(withMediaType: .video).first else { throw RestRemover.Failure.unreadable }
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
        guard reader.startReading() else { throw reader.error ?? RestRemover.Failure.unreadable }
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

    func checkEnd() throws { if reader.status == .failed { throw reader.error ?? RestRemover.Failure.unreadable } }

    private static func next(_ output: AVAssetReaderTrackOutput) -> Piece? {
        while let sample = autoreleasepool(invoking: { output.copyNextSampleBuffer() }) {
            // Some buffers only mark a place in the file.
            guard CMSampleBufferGetNumSamples(sample) > 0 else { continue }
            return Piece(sample: sample, time: CMSampleBufferGetPresentationTimeStamp(sample).seconds)
        }
        return nil
    }
}
