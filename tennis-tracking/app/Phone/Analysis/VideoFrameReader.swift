@preconcurrency import AVFoundation
import CoreImage

/// Frames of a recorded video at chosen movie times (seconds from its first frame).
struct VideoFrameReader {
    enum Failure: Error { case noVideo }

    struct Frame {
        var image: CIImage
        /// The time the frame was really shown, not the time that was asked for.
        var time: Double
    }

    /// How long the video track really is, which can be less than the list of frame times says.
    let duration: Double
    private let asset: AVURLAsset
    private let track: AVAssetTrack
    private let generator: AVAssetImageGenerator
    /// For a rest with one picture a second.
    private let wideGenerator: AVAssetImageGenerator

    init(url: URL) async throws {
        asset = AVURLAsset(url: url, options: [AVURLAssetPreferPreciseDurationAndTimingKey: true])
        guard let track = try await asset.loadTracks(withMediaType: .video).first else { throw Failure.noVideo }
        self.track = track
        let end = try await track.load(.timeRange).end.seconds
        duration = end.isFinite ? end : .infinity
        // Key frames are 0.5 s apart, so this tolerance always allows one, which decodes on its own.
        generator = Self.generator(asset, tolerance: 0.25)
        wideGenerator = Self.generator(asset, tolerance: 0.6)
    }

    private static func generator(_ asset: AVAsset, tolerance: Double) -> AVAssetImageGenerator {
        let generator = AVAssetImageGenerator(asset: asset)
        generator.requestedTimeToleranceBefore = CMTime(seconds: tolerance, preferredTimescale: 600)
        generator.requestedTimeToleranceAfter = CMTime(seconds: tolerance, preferredTimescale: 600)
        generator.appliesPreferredTrackTransform = true
        return generator
    }

    func keyFrame(near time: Double) async throws -> Frame {
        let place = CMTime(seconds: time, preferredTimescale: 90_000)
        let result: (image: CGImage, actualTime: CMTime)
        do { result = try await generator.image(at: place) } catch where !(error is CancellationError) { result = try await wideGenerator.image(at: place) }
        return Frame(image: CIImage(cgImage: result.image), time: result.actualTime.seconds)
    }

    /// Decodes one stretch in order and hands over the frame nearest to each time.
    func frames(at times: [Double], _ body: (Frame) throws -> Void) throws {
        guard let first = times.first, let last = times.last else { return }
        let reader = try AVAssetReader(asset: asset)
        reader.timeRange = CMTimeRange(start: CMTime(seconds: max(0, first - 0.02), preferredTimescale: 90_000),
                                       end: CMTime(seconds: last + 0.05, preferredTimescale: 90_000))
        let output = AVAssetReaderTrackOutput(track: track, outputSettings: [
            kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange,
        ])
        output.alwaysCopiesSampleData = false
        reader.add(output)
        guard reader.startReading() else { throw reader.error ?? Failure.noVideo }
        defer { reader.cancelReading() }
        var next = 0
        while next < times.count, let sample = output.copyNextSampleBuffer() {
            try Task.checkCancellation()
            guard let pixels = CMSampleBufferGetImageBuffer(sample) else { continue }
            let time = CMSampleBufferGetPresentationTimeStamp(sample).seconds
            // Half a frame early is already the nearest one.
            guard time >= times[next] - 1.0 / 120 else { continue }
            try autoreleasepool { try body(Frame(image: CIImage(cvPixelBuffer: pixels), time: time)) }
            while next < times.count, times[next] <= time + 1.0 / 120 { next += 1 }
        }
        if reader.status == .failed { throw reader.error ?? Failure.noVideo }
    }
}
