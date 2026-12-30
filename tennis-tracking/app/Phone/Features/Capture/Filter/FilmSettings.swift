import AVFoundation

/// How the film is stored, the same for every way of making it.
enum FilmSettings {
    static let width = 1920
    static let height = 1080
    static let audioRate = 48_000.0
    /// The analysis reads key frames alone when it only needs the player's place, and a film is cut at key frames.
    static let keyFrameSeconds = 0.5

    static func video(framesPerSecond: Int) -> [String: Any] { [
        AVVideoCodecKey: AVVideoCodecType.hevc,
        AVVideoWidthKey: width,
        AVVideoHeightKey: height,
        AVVideoCompressionPropertiesKey: [
            AVVideoAverageBitRateKey: Int(CaptureSafety.videoBitsPerSecond(framesPerSecond)),
            AVVideoExpectedSourceFrameRateKey: framesPerSecond,
            AVVideoMaxKeyFrameIntervalDurationKey: keyFrameSeconds,
            AVVideoAllowFrameReorderingKey: false,
        ] as [String: Any],
    ] }

    static var audio: [String: Any] { [
        AVFormatIDKey: kAudioFormatMPEG4AAC,
        AVSampleRateKey: audioRate,
        AVNumberOfChannelsKey: 1,
        AVEncoderBitRateKey: Int(CaptureSafety.audioBitsPerSecond),
    ] }
}
