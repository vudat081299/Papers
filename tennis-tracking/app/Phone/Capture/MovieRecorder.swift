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
final class MovieRecorder {
    enum Failure: Error { case cannotStart, noFrames, tooManyParts }

    let part: Int
    private let folder: URL
    private let writer: AVAssetWriter
    private let video: AVAssetWriterInput
    private let audio: AVAssetWriterInput
    private let framesFile: FileHandle
    private var times: [Double] = []
    private(set) var dropped = 0
    private var started = false
    private var unsaved = Data()

    init(folder: URL) throws {
        guard let part = VideoParts.next(in: folder) else { throw Failure.tooManyParts }
        self.part = part
        self.folder = folder
        writer = try AVAssetWriter(outputURL: VideoParts.video(part, in: folder), fileType: .mov)
        // Fragments keep the file readable if the app is killed before it is closed.
        writer.movieFragmentInterval = CMTime(seconds: 10, preferredTimescale: 600)
        video = AVAssetWriterInput(mediaType: .video, outputSettings: [
            AVVideoCodecKey: AVVideoCodecType.hevc,
            AVVideoWidthKey: 1920,
            AVVideoHeightKey: 1080,
            AVVideoCompressionPropertiesKey: [
                AVVideoAverageBitRateKey: Int(CaptureSafety.videoBitsPerSecond),
                AVVideoExpectedSourceFrameRateKey: 60,
                // The analysis reads key frames alone when it only needs the player's place.
                AVVideoMaxKeyFrameIntervalDurationKey: 0.5,
                AVVideoAllowFrameReorderingKey: false,
            ] as [String: Any],
        ])
        audio = AVAssetWriterInput(mediaType: .audio, outputSettings: [
            AVFormatIDKey: kAudioFormatMPEG4AAC,
            AVSampleRateKey: 48_000,
            AVNumberOfChannelsKey: 1,
            AVEncoderBitRateKey: Int(CaptureSafety.audioBitsPerSecond),
        ])
        for input in [video, audio] {
            input.expectsMediaDataInRealTime = true
            guard writer.canAdd(input) else { throw Failure.cannotStart }
            writer.add(input)
        }
        let framesURL = VideoParts.frames(part, in: folder)
        try FrameTimes.header(count: 0).write(to: framesURL)
        framesFile = try FileHandle(forWritingTo: framesURL)
        try framesFile.seekToEnd()
        guard writer.startWriting() else { throw writer.error ?? Failure.cannotStart }
    }

    /// `sample` already carries host-clock times.
    func append(video sample: CMSampleBuffer) throws {
        let time = CMSampleBufferGetPresentationTimeStamp(sample)
        if !started {
            writer.startSession(atSourceTime: time)
            started = true
        }
        guard video.isReadyForMoreMediaData else {
            // An input of a failed writer is never ready again; without this the film would end without a word.
            if writer.status == .failed { throw writer.error ?? Failure.cannotStart }
            dropped += 1
            return
        }
        guard video.append(sample) else { throw writer.error ?? Failure.cannotStart }
        times.append(time.seconds)
        withUnsafeBytes(of: time.seconds.bitPattern.littleEndian) { unsaved.append(contentsOf: $0) }
        if unsaved.count >= 8 * 60 { try flushTimes() }
    }

    func append(audio sample: CMSampleBuffer) throws {
        guard started, audio.isReadyForMoreMediaData else { return }
        guard audio.append(sample) else { throw writer.error ?? Failure.cannotStart }
    }

    func countDropped() { if started { dropped += 1 } }

    var frameCount: Int { times.count }

    /// Answers with an error when the end of the file is missing; what was written before stays playable.
    func finish(_ completion: @escaping @Sendable (Error?) -> Void) {
        do {
            try flushTimes()
            try framesFile.close()
            // With the count in the header the file is complete; before that readers use its length.
            try FrameTimes.encode(times).write(to: VideoParts.frames(part, in: folder), options: .atomic)
        } catch {
            // The open file already holds the same times, so only the header is missing.
            Log.fail(.writer, "close the frame times of part \(part)", error)
        }
        guard started, !times.isEmpty else {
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

    func flushTimes() throws {
        guard !unsaved.isEmpty else { return }
        try framesFile.write(contentsOf: unsaved)
        unsaved.removeAll(keepingCapacity: true)
    }

    /// For a file that was not closed: frame times past its playable end are taken out.
    static func trimFrames(_ part: Int, in folder: URL) async {
        let url = VideoParts.video(part, in: folder)
        guard FileManager.default.fileExists(atPath: url.path) else { return }
        do {
            let seconds = try await AVURLAsset(url: url).load(.duration).seconds
            try VideoParts.trim(part, in: folder, toSeconds: seconds)
        } catch {
            Log.fail(.writer, "read the end of part \(part)", error)
            try? VideoParts.trim(part, in: folder, toSeconds: 0)
        }
    }
}
