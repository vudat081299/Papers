@preconcurrency import AVFoundation
import TennisCore

/// Writes one part of a session from pictures that are already compressed: the film with its sound, and the time of every picture.
/// What is not appended stays a break in the time line, as after a phone call. Used on one queue only.
final class EncodedFilm: @unchecked Sendable {
    /// Closing a film waits this long for the disk: two minutes of pictures may come at once. The system gives an app that was left about 30 seconds.
    private static let patience = 20.0
    /// Two and a half minutes of pictures the disk did not take: it will not catch up.
    private static let mostWaiting = 9_000

    private let film: URL
    private let frames: FrameLog
    private let framesURL: URL
    private let queue: DispatchQueue
    private let hasSound: Bool
    /// Made with the first picture, which carries the format.
    private var writer: AVAssetWriter?
    private var video: AVAssetWriterInput?
    private var audio: SoundTrack?
    private var waitingFrames: [CMSampleBuffer] = []
    private var waitingSound: [CMSampleBuffer] = []

    init(film: URL, frames url: URL, queue: DispatchQueue, hasSound: Bool = true) throws {
        self.film = film
        self.queue = queue
        self.hasSound = hasSound
        framesURL = url
        frames = try FrameLog(url)
    }

    var frameCount: Int { frames.times.count + waitingFrames.count }
    var times: [Double] { frames.times }
    /// The disk is behind; a source that can wait should.
    var isBehind: Bool { waitingFrames.count > 60 || waitingSound.count > 200 }

    func append(frames new: [CMSampleBuffer], sound: [CMSampleBuffer]) throws {
        // What comes now does not count: at the end that is everything that still waited for a verdict.
        guard waitingFrames.count < Self.mostWaiting else { throw MovieRecorder.Failure.cannotStart }
        if writer == nil, let first = new.first { try open(with: first) }
        waitingFrames += new
        if writer != nil { waitingSound += sound }
        try write()
    }

    /// Hands over what the file takes now.
    func write() throws {
        // An input of a failed writer is never ready again.
        if writer?.status == .failed { throw failure }
        try hand(&waitingFrames) { sample in
            guard let video, video.isReadyForMoreMediaData else { return .busy }
            guard video.append(sample) else { return .refused }
            try frames.append(CMSampleBufferGetPresentationTimeStamp(sample).seconds)
            return .taken
        }
        try hand(&waitingSound) { audio?.append($0) ?? .busy }
    }

    private func hand(_ samples: inout [CMSampleBuffer], to append: (CMSampleBuffer) throws -> SoundTrack.Answer) throws {
        var count = 0
        defer { samples.removeFirst(count) }
        while count < samples.count {
            switch try append(samples[count]) {
            case .taken: count += 1
            case .busy: return
            case .refused: throw failure
            }
        }
    }

    private var failure: Error { writer?.error ?? MovieRecorder.Failure.cannotStart }

    /// Nothing may be appended for a while, so what still waits goes on into the file by itself.
    func drain() {
        do {
            try write()
            try frames.flush()
        } catch {
            return Log.fail(.writer, "write what still waits", error)
        }
        guard video != nil, !waitingFrames.isEmpty || !waitingSound.isEmpty else { return }
        queue.asyncAfter(deadline: .now() + 0.02) { self.drain() }
    }

    /// Answers with an error when the end of the film is missing. A film without a picture leaves no files.
    func finish(_ completion: @escaping @Sendable (Error?) -> Void) {
        finish(until: Date().addingTimeInterval(Self.patience), completion)
    }

    private func finish(until deadline: Date, _ completion: @escaping @Sendable (Error?) -> Void) {
        do {
            try write()
        } catch {
            return close(completion, failure: error)
        }
        // An input that is done must not hold up the other one.
        if waitingFrames.isEmpty { endVideo() }
        if waitingSound.isEmpty { endAudio() }
        guard video != nil || audio != nil else { return close(completion, failure: nil) }
        guard Date() < deadline else { return close(completion, failure: MovieRecorder.Failure.cannotStart) }
        queue.asyncAfter(deadline: .now() + 0.02) { self.finish(until: deadline, completion) }
    }

    private func endVideo() {
        video?.markAsFinished()
        video = nil
    }

    private func endAudio() {
        audio?.end()
        audio = nil
    }

    private func close(_ completion: @escaping @Sendable (Error?) -> Void, failure problem: Error?) {
        do { try frames.close() } catch { Log.fail(.writer, "close the frame times of \(film.lastPathComponent)", error) }
        guard let writer, !frames.times.isEmpty else {
            if let writer, writer.status == .writing { writer.cancelWriting() }
            try? FileManager.default.removeItem(at: film)
            try? FileManager.default.removeItem(at: framesURL)
            return completion(problem ?? MovieRecorder.Failure.noFrames)
        }
        guard writer.status == .writing else { return completion(problem ?? failure) }
        endVideo()
        endAudio()
        writer.finishWriting { completion(writer.status == .completed ? problem : writer.error ?? MovieRecorder.Failure.cannotStart) }
    }

    private func open(with first: CMSampleBuffer) throws {
        let writer = try AVAssetWriter(outputURL: film, fileType: .mov)
        writer.movieFragmentInterval = CMTime(seconds: 10, preferredTimescale: 600)
        let video = AVAssetWriterInput(mediaType: .video, outputSettings: nil, sourceFormatHint: CMSampleBufferGetFormatDescription(first))
        // Fine enough that a picture keeps the time written beside it.
        video.mediaTimeScale = 90_000
        let audio = hasSound ? AVAssetWriterInput(mediaType: .audio, outputSettings: FilmSettings.audio) : nil
        for input in [video, audio].compactMap({ $0 }) {
            // Otherwise pictures would have to wait for sound that may never come.
            input.expectsMediaDataInRealTime = true
            guard writer.canAdd(input) else { throw MovieRecorder.Failure.cannotStart }
            writer.add(input)
        }
        guard writer.startWriting() else { throw writer.error ?? MovieRecorder.Failure.cannotStart }
        let start = CMSampleBufferGetPresentationTimeStamp(first)
        writer.startSession(atSourceTime: start)
        (self.writer, self.video, self.audio) = (writer, video, audio.map { SoundTrack($0, from: start.seconds) })
    }
}
