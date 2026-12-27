@preconcurrency import AVFoundation
import TennisCore

struct RecordingResult: Sendable {
    var frames: Int
    var dropped: Int
    var seconds: Double
}

/// Writes one session's video and the time of every frame. Lives on the capture queue only.
final class MovieRecorder {
    enum Failure: Error { case cannotStart, noFrames }

    private let writer: AVAssetWriter
    private let video: AVAssetWriterInput
    private let audio: AVAssetWriterInput
    private let framesURL: URL
    private let framesFile: FileHandle
    private var times: [Double] = []
    private(set) var dropped = 0
    private var started = false
    private var unsaved = Data()

    init(folder: URL) throws {
        writer = try AVAssetWriter(outputURL: folder.appendingPathComponent(SessionStore.File.video), fileType: .mov)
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
        framesURL = folder.appendingPathComponent(SessionStore.File.frames)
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
        guard video.isReadyForMoreMediaData else { dropped += 1; return }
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

    var writtenSeconds: Double { (times.last ?? 0) - (times.first ?? 0) }

    func finish(_ completion: @escaping @Sendable (Result<RecordingResult, Error>) -> Void) {
        let result = RecordingResult(frames: times.count, dropped: dropped, seconds: writtenSeconds)
        do {
            try flushTimes()
            try framesFile.close()
            // With the count in the header the file is complete; before that readers use its length.
            try FrameTimes.encode(times).write(to: framesURL, options: .atomic)
        } catch {
            // The open file already holds the same times, so only the header is missing.
        }
        guard started, !times.isEmpty else {
            writer.cancelWriting()
            completion(.failure(Failure.noFrames))
            return
        }
        guard writer.status == .writing else {
            completion(.failure(writer.error ?? Failure.cannotStart))
            return
        }
        video.markAsFinished()
        audio.markAsFinished()
        let writer = writer
        writer.finishWriting {
            completion(writer.status == .completed ? .success(result) : .failure(writer.error ?? Failure.cannotStart))
        }
    }

    private func flushTimes() throws {
        guard !unsaved.isEmpty else { return }
        try framesFile.write(contentsOf: unsaved)
        unsaved.removeAll(keepingCapacity: true)
    }
}
