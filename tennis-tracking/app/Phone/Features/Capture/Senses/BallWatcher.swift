@preconcurrency import AVFoundation
import Vision

/// Looks for a ball that flies, with the trajectory finder that comes with iOS. One picture at a time: while it is busy the others are left out,
/// so filming never waits for it.
final class BallWatcher: @unchecked Sendable {
    struct Flight: Sendable {
        let id: UUID
        /// Shares of the picture from its top left.
        let points: [CGPoint]
        let confidence: Float
        let start: Double
        let seconds: Double
    }

    private struct Picture: @unchecked Sendable { let sample: CMSampleBuffer }

    /// A small thing far away: shares of the width of the picture.
    private static let radius: ClosedRange<Float> = 0.0008...0.02
    private static let pointsNeeded = 6

    private let queue = DispatchQueue(label: "capture.ball", qos: .utility)
    /// It remembers the pictures before, so it is made anew after a break.
    private var request: VNDetectTrajectoriesRequest?

    /// `isNew`: the pictures before were not of this stretch. Answers on a queue of its own; `nil` when it failed.
    func watch(_ sample: CMSampleBuffer, isNew: Bool, then: @escaping @Sendable ([Flight]?) -> Void) {
        let picture = Picture(sample: sample)
        queue.async { then(self.flights(in: picture.sample, isNew: isNew)) }
    }

    private func flights(in sample: CMSampleBuffer, isNew: Bool) -> [Flight]? {
        if isNew || request == nil { request = Self.makeRequest() }
        guard let request else { return nil }
        do {
            try autoreleasepool { try VNImageRequestHandler(cmSampleBuffer: sample, options: [:]).perform([request]) }
        } catch {
            self.request = nil
            return nil
        }
        return (request.results ?? []).map { found in
            Flight(id: found.uuid, points: found.detectedPoints.map { CGPoint(x: $0.x, y: 1 - $0.y) }, confidence: found.confidence, start: found.timeRange.start.seconds,
                   seconds: found.timeRange.duration.seconds)
        }
    }

    private static func makeRequest() -> VNDetectTrajectoriesRequest {
        let request = VNDetectTrajectoriesRequest(frameAnalysisSpacing: .zero, trajectoryLength: pointsNeeded, completionHandler: nil)
        request.objectMinimumNormalizedRadius = radius.lowerBound
        request.objectMaximumNormalizedRadius = radius.upperBound
        return request
    }
}
