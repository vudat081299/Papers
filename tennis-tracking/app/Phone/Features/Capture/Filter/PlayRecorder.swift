@preconcurrency import AVFoundation
import TennisCore

/// Films all the time but writes the rests with few pictures: compressed pictures and their sound wait in memory for up to two minutes,
/// until `PlayFilter` says what becomes of them. Lives on the capture queue only.
final class PlayRecorder: FilmWriter, @unchecked Sendable {
    /// Two minutes at 60 pictures a second are about 180 MB. More only comes when something is wrong; then the oldest are kept whole.
    private static let maxBytes = 260_000_000

    let part: Int
    private let options: CaptureOptions
    private let queue: DispatchQueue
    private let film: EncodedFilm
    private var encoder: FrameEncoder?
    private var waiting: WaitingFilm<CMSampleBuffer>
    /// Made with the first picture.
    private var filter: PlayFilter?
    private var trialStart: Double?
    private var lastTime = -Double.infinity
    /// The next picture has nothing before it to build on.
    private var needsKey = true
    private var lastKey = -Double.infinity
    /// Told with the next picture, where the engine can act on it. A broken encoder still leaves a file to write to.
    private var encoderFailure: Error?
    private var fileFailure: Error?
    private(set) var dropped = 0
    private(set) var taken = 0

    init(folder: URL, options: CaptureOptions, queue: DispatchQueue, codec: CMVideoCodecType = kCMVideoCodecType_HEVC) throws {
        guard let part = VideoParts.next(in: folder) else { throw MovieRecorder.Failure.tooManyParts }
        self.part = part
        self.options = options
        self.queue = queue
        waiting = WaitingFilm(maxSeconds: PlayFilter.blockS + PlayFilter.waitS(options) + 5, maxBytes: Self.maxBytes)
        film = try EncodedFilm(film: VideoParts.video(part, in: folder), frames: VideoParts.frames(part, in: folder), queue: queue)
        do {
            encoder = try FrameEncoder(codec: codec, framesPerSecond: options.framesPerSecond, secondsPerKey: Self.secondsPerKey(options), queue: queue) { [weak self] in self?.take($0) }
        } catch {
            // Takes its empty files away; another recorder begins in their place.
            film.finish { _ in }
            throw error
        }
    }

    var frameCount: Int { film.frameCount }
    var keptSeconds: Double? { waiting.keptSeconds }
    var backlog: FilmBacklog? { FilmBacklog(seconds: waiting.seconds, bytes: waiting.bytes) }

    /// Only a key frame can stay alone in a rest.
    private static func secondsPerKey(_ options: CaptureOptions) -> Double { min(FilmSettings.keyFrameSeconds, 1 / Double(options.restFPS)) }

    func append(video sample: CMSampleBuffer) throws {
        if let failure = fileFailure ?? encoderFailure { throw failure }
        guard let pixels = CMSampleBufferGetImageBuffer(sample), let encoder else { return }
        let stamp = CMSampleBufferGetPresentationTimeStamp(sample)
        let time = stamp.seconds
        if filter == nil {
            filter = PlayFilter(options, from: time)
            filter?.setTrial(since: trialStart, now: time)
        }
        // A quarter of a picture early is on time.
        let isKey = needsKey || time - lastKey >= Self.secondsPerKey(options) - 0.004
        guard try encoder.encode(pixels, at: stamp, duration: CMSampleBufferGetDuration(sample), isKey: isKey) else {
            dropped += 1
            return
        }
        needsKey = false
        if isKey { lastKey = time }
        taken += 1
        lastTime = time
        try film.write()
    }

    func append(audio sample: CMSampleBuffer) throws {
        guard filter != nil, let copy = SoundPiece.copy(sample) else { return }
        let time = CMSampleBufferGetPresentationTimeStamp(sample).seconds
        waiting.add(sound: copy, at: time)
        try film.write()
    }

    func countDropped() { if taken > 0 { dropped += 1 } }

    func setBlock(since start: Double?) {
        trialStart = start
        filter?.setTrial(since: start, now: lastTime)
    }

    func take(_ news: SenseNews) { filter?.take(news) }

    func pause() throws {
        encoder?.complete()
        needsKey = true
        // Behind the answers of the encoder.
        queue.async {
            self.settle(isOver: true)
            self.film.drain()
        }
    }

    func finish(_ completion: @escaping @Sendable (Error?) -> Void) {
        encoder?.complete()
        queue.async {
            self.encoder = nil
            self.settle(isOver: true)
            let failure = self.fileFailure
            self.film.finish { completion(failure ?? $0) }
        }
    }

    // MARK: What waits

    private func take(_ output: FrameEncoder.Output) {
        switch output {
        case .frame(let frame):
            waiting.add(frame: frame.sample, at: frame.time, isKey: frame.isKey, bytes: frame.bytes)
            settle()
        case .lost: dropped += 1
        case .failed(let status): encoderFailure = FrameEncoder.Failure.refused(status)
        }
    }

    private func settle(isOver: Bool = false) {
        let now = lastTime
        filter?.forget(before: now)
        guard let filter else { return }
        let ready = waiting.settle(isOver: isOver) { filter.verdict($0, now: now) }
        guard fileFailure == nil, !ready.frames.isEmpty || !ready.sound.isEmpty else { return }
        do { try film.append(frames: ready.frames, sound: ready.sound) } catch { fileFailure = error }
    }
}
