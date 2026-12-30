@preconcurrency import AVFoundation
import TennisCore

/// Films all the time but writes only what has a ball in play: compressed pictures and their sound wait in memory for some seconds,
/// until `PlayFilter` says whether they are kept. Lives on the capture queue only.
final class PlayRecorder: FilmWriter, @unchecked Sendable {
    let part: Int
    private let queue: DispatchQueue
    private let film: EncodedFilm
    private let watcher: CourtWatcher?
    private var encoder: FrameEncoder?
    private var waiting = WaitingFilm<CMSampleBuffer>()
    /// Made with the first picture.
    private var filter: PlayFilter?
    private var blockStart: Double?
    private var lastTime = -Double.infinity
    private var lastLook = -Double.infinity
    private var isLooking = false
    /// The next picture has nothing before it to build on.
    private var needsKey = true
    /// Told with the next picture, where the engine can act on it. A broken encoder still leaves a file to write to.
    private var encoderFailure: Error?
    private var fileFailure: Error?
    private(set) var dropped = 0
    private(set) var taken = 0

    /// `watcher`: `nil` when only the sound decides.
    init(folder: URL, options: CaptureOptions, queue: DispatchQueue, watcher: CourtWatcher?, codec: CMVideoCodecType = kCMVideoCodecType_HEVC) throws {
        guard let part = VideoParts.next(in: folder) else { throw MovieRecorder.Failure.tooManyParts }
        self.part = part
        self.queue = queue
        self.watcher = watcher
        film = try EncodedFilm(film: VideoParts.video(part, in: folder), frames: VideoParts.frames(part, in: folder), queue: queue)
        do {
            encoder = try FrameEncoder(codec: codec, framesPerSecond: options.framesPerSecond, queue: queue) { [weak self] in self?.take($0) }
        } catch {
            // Takes its empty files away; another recorder begins in their place.
            film.finish { _ in }
            throw error
        }
    }

    var frameCount: Int { film.frameCount }
    var keptSeconds: Double? { waiting.keptSeconds }

    func append(video sample: CMSampleBuffer) throws {
        if let failure = fileFailure ?? encoderFailure { throw failure }
        guard let pixels = CMSampleBufferGetImageBuffer(sample), let encoder else { return }
        let stamp = CMSampleBufferGetPresentationTimeStamp(sample)
        let time = stamp.seconds
        if filter == nil {
            filter = PlayFilter(from: time)
            filter?.setBlock(since: blockStart, now: time)
        }
        // After a break the encoder would build on a picture from before it.
        let isKey = needsKey || time - lastTime > FilmSettings.keyFrameSeconds
        guard try encoder.encode(pixels, at: stamp, duration: CMSampleBufferGetDuration(sample), isKey: isKey) else {
            dropped += 1
            return
        }
        needsKey = false
        taken += 1
        lastTime = time
        look(pixels, at: time)
        try film.write()
    }

    func append(audio sample: CMSampleBuffer) throws {
        guard filter != nil, let copy = SoundPiece.copy(sample) else { return }
        let time = CMSampleBufferGetPresentationTimeStamp(sample).seconds
        if let sound = SoundPiece.values(copy) { filter?.hear(sound.values, rate: sound.rate, at: time) }
        waiting.add(sound: copy, at: time)
    }

    func countDropped() { if taken > 0 { dropped += 1 } }

    func setBlock(since start: Double?) {
        blockStart = start
        filter?.setBlock(since: start, now: lastTime)
    }

    func take(_ swings: RecentSwings) { filter?.take(swings) }

    func pause() throws {
        encoder?.complete()
        needsKey = true
        // Behind the answers of the encoder.
        queue.async {
            self.settle(isOver: true)
            do { try self.film.flushTimes() } catch { Log.fail(.writer, "save frame times", error) }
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
        guard let filter else { return }
        let now = lastTime
        let ready = waiting.settle(isOver: isOver) { filter.verdict($0, now: now) }
        guard fileFailure == nil, !ready.frames.isEmpty || !ready.sound.isEmpty else { return }
        do { try film.append(frames: ready.frames, sound: ready.sound) } catch { fileFailure = error }
    }

    private func look(_ pixels: CVPixelBuffer, at time: Double) {
        guard let watcher, !isLooking, time - lastLook >= CourtWatcher.interval, CourtWatcher.isRested else { return }
        lastLook = time
        isLooking = true
        filter?.startLook(at: time)
        watcher.look(at: pixels) { [weak self] sees in
            self?.queue.async {
                self?.isLooking = false
                self?.filter?.endLook(at: time, sees: sees)
            }
        }
    }
}
