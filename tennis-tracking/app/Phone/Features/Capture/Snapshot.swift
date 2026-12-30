import AVFoundation
import CoreImage

/// One picture of the camera, in full size.
struct Snapshot: @unchecked Sendable {
    let image: CGImage
    /// Host time of the frame, the clock of `frames.tfrm`.
    let time: Double
}

/// Who waits for a snapshot: the next frame answers them all. Lives on the capture queue only.
final class SnapshotRequests {
    private let context = CIContext(options: [.cacheIntermediates: false])
    private var waiting: [CheckedContinuation<Snapshot, Error>] = []

    var isEmpty: Bool { waiting.isEmpty }

    func add(_ continuation: CheckedContinuation<Snapshot, Error>) { waiting.append(continuation) }

    func answer(with sample: CMSampleBuffer) {
        guard !isEmpty, let pixels = CMSampleBufferGetImageBuffer(sample) else { return }
        let image = CIImage(cvPixelBuffer: pixels)
        guard let picture = context.createCGImage(image, from: image.extent) else { return }
        let snapshot = Snapshot(image: picture, time: CMSampleBufferGetPresentationTimeStamp(sample).seconds)
        waiting.forEach { $0.resume(returning: snapshot) }
        waiting = []
    }

    func fail() {
        waiting.forEach { $0.resume(throwing: CaptureFailure.notRunning) }
        waiting = []
    }
}
