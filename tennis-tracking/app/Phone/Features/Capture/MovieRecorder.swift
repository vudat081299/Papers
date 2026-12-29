@preconcurrency import AVFoundation
import TennisCore

struct RecordingResult: Sendable {
    var dropped: Int
    /// Written since Start.
    var frames: Int
    /// Files the session consists of now; more than one when the system closed the encoder in between.
    var parts: Int
    /// The last file was closed the normal way.
    var isWhole: Bool
}

/// Writes one video file and the time of every frame. Lives on the capture queue only.
/// A break in the frames, such as a phone call, stays a break in the movie's time line.
final class MovieRecorder: FilmWriter, @unchecked Sendable {
    enum Failure: Error { case cannotStart, noFrames, tooManyParts }

    let part: Int
    private let folder: URL
    private let writer: AVAssetWriter
    private let video: AVAssetWriterInput
    private let audio: AVAssetWriterInput
    private let frames: FrameLog
    private(set) var dropped = 0
    /// Made with the first picture.
    private var sound: SoundTrack?

    init(folder: URL) throws {
        guard let part = VideoParts.next(in: folder) else { throw Failure.tooManyParts }
        self.part = part
        self.folder = folder
        writer = try AVAssetWriter(outputURL: VideoParts.video(part, in: folder), fileType: .mov)
        // Fragments keep the file readable if the app is killed before it is closed.
        writer.movieFragmentInterval = CMTime(seconds: 10, preferredTimescale: 600)
        video = AVAssetWriterInput(mediaType: .video, outputSettings: FilmSettings.video)
        audio = AVAssetWriterInput(mediaType: .audio, outputSettings: FilmSettings.audio)
        for input in [video, audio] {
            input.expectsMediaDataInRealTime = true
            guard writer.canAdd(input) else { throw Failure.cannotStart }
            writer.add(input)
        }
        frames = try FrameLog(VideoParts.frames(part, in: folder))
        guard writer.startWriting() else { throw writer.error ?? Failure.cannotStart }
    }

    func append(video sample: CMSampleBuffer) throws {
        let time = CMSampleBufferGetPresentationTimeStamp(sample)
        if sound == nil {
            writer.startSession(atSourceTime: time)
            sound = SoundTrack(audio, from: time.seconds)
        }
        guard video.isReadyForMoreMediaData else {
            // An input of a failed writer is never ready again; without this the film would end without a word.
            if writer.status == .failed { throw writer.error ?? Failure.cannotStart }
            dropped += 1
            return
        }
        guard video.append(sample) else { throw writer.error ?? Failure.cannotStart }
        try frames.append(time.seconds)
    }

    func append(audio sample: CMSampleBuffer) throws {
        // Sound the disk had no time for is lost and leaves silence.
        if sound?.append(sample) == .refused { throw writer.error ?? Failure.cannotStart }
    }

    func countDropped() { if sound != nil { dropped += 1 } }

    var frameCount: Int { frames.times.count }
    var taken: Int { frameCount }
    var keptSeconds: Double? { nil }

    func pause() throws { try frames.flush() }
    func setBlock(since start: Double?) {}
    func take(_ swings: RecentSwings) {}

    func finish(_ completion: @escaping @Sendable (Error?) -> Void) {
        do {
            try frames.close()
        } catch {
            // The open file already holds the same times, so only the header is missing.
            Log.fail(.writer, "close the frame times of part \(part)", error)
        }
        guard frameCount > 0 else {
            if writer.status == .writing { writer.cancelWriting() }
            // An empty pair would look like a video to everything that comes after.
            try? FileManager.default.removeItem(at: VideoParts.video(part, in: folder))
            try? FileManager.default.removeItem(at: VideoParts.frames(part, in: folder))
            completion(Failure.noFrames)
            return
        }
        guard writer.status == .writing else {
            completion(writer.error ?? Failure.cannotStart)
            return
        }
        video.markAsFinished()
        audio.markAsFinished()
        let writer = writer
        writer.finishWriting {
            completion(writer.status == .completed ? nil : writer.error ?? Failure.cannotStart)
        }
    }

    @Sendable static func playableSeconds(_ film: URL) async throws -> Double { try await AVURLAsset(url: film).load(.duration).seconds }
}
