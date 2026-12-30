@preconcurrency import AVFoundation
import VideoToolbox

/// Compresses pictures of the camera without writing them anywhere. Called on one queue; the answers come on the same one, in order.
final class FrameEncoder: @unchecked Sendable {
    struct Frame: @unchecked Sendable {
        let sample: CMSampleBuffer
        let time: Double
        let isKey: Bool
        let bytes: Int
    }

    enum Output: Sendable {
        case frame(Frame)
        /// The encoder left this picture out.
        case lost
        case failed(OSStatus)
    }

    enum Failure: Error { case refused(OSStatus), stuck }

    /// About a fifth of a second; the camera has only so many buffers to lend.
    private static let mostWaiting = 12
    private static let longestSilence = 2.0

    private let session: VTCompressionSession
    private let queue: DispatchQueue
    private let onOutput: (Output) -> Void
    private var waiting = 0
    private var lastOutput: Double?

    /// `codec`: another one than HEVC only where there is no encoder for it, as in some simulators.
    init(codec: CMVideoCodecType = kCMVideoCodecType_HEVC, framesPerSecond: Int, secondsPerKey: Double, queue: DispatchQueue, onOutput: @escaping (Output) -> Void) throws {
        self.queue = queue
        self.onOutput = onOutput
        var made: VTCompressionSession?
        let status = VTCompressionSessionCreate(allocator: kCFAllocatorDefault, width: Int32(FilmSettings.width), height: Int32(FilmSettings.height),
                                                codecType: codec, encoderSpecification: nil, imageBufferAttributes: nil, compressedDataAllocator: nil,
                                                outputCallback: nil, refcon: nil, compressionSessionOut: &made)
        guard status == noErr, let made else { throw Failure.refused(status) }
        session = made
        let settings: [CFString: Any] = [
            kVTCompressionPropertyKey_RealTime: true,
            kVTCompressionPropertyKey_AllowFrameReordering: false,
            kVTCompressionPropertyKey_AverageBitRate: Int(CaptureSafety.videoBitsPerSecond(framesPerSecond)),
            kVTCompressionPropertyKey_ExpectedFrameRate: framesPerSecond,
            kVTCompressionPropertyKey_MaxKeyFrameIntervalDuration: secondsPerKey,
        ]
        for (key, value) in settings {
            let status = VTSessionSetProperty(session, key: key, value: value as CFTypeRef)
            if status != noErr { Log.note(.writer, "encoder refused \(key), status \(status)") }
        }
        VTCompressionSessionPrepareToEncodeFrames(session)
    }

    deinit { VTCompressionSessionInvalidate(session) }

    /// `false` when it is too busy to take the picture. `isKey`: this one must be playable alone.
    func encode(_ pixels: CVPixelBuffer, at time: CMTime, duration: CMTime, isKey: Bool) throws -> Bool {
        if waiting == 0 { lastOutput = time.seconds }
        guard waiting < Self.mostWaiting else {
            if let lastOutput, time.seconds - lastOutput > Self.longestSilence { throw Failure.stuck }
            return false
        }
        let properties = isKey ? [kVTEncodeFrameOptionKey_ForceKeyFrame: true] as CFDictionary : nil
        let status = VTCompressionSessionEncodeFrame(session, imageBuffer: pixels, presentationTimeStamp: time, duration: duration,
                                                     frameProperties: properties, infoFlagsOut: nil) { [weak self] status, _, sample in
            let output = Self.output(status, sample)
            self?.queue.async { self?.take(output, at: time.seconds) }
        }
        guard status == noErr else { throw Failure.refused(status) }
        waiting += 1
        return true
    }

    /// Everything handed in so far is compressed when this returns; its answers are on the queue by then.
    func complete() { VTCompressionSessionCompleteFrames(session, untilPresentationTimeStamp: .invalid) }

    private func take(_ output: Output, at time: Double) {
        waiting -= 1
        lastOutput = time
        onOutput(output)
    }

    private static func output(_ status: OSStatus, _ sample: CMSampleBuffer?) -> Output {
        guard status == noErr else { return .failed(status) }
        guard let sample, CMSampleBufferDataIsReady(sample) else { return .lost }
        return .frame(Frame(sample: sample, time: CMSampleBufferGetPresentationTimeStamp(sample).seconds,
                            isKey: CompressedSample.isKey(sample), bytes: CMSampleBufferGetTotalSampleSize(sample)))
    }
}
