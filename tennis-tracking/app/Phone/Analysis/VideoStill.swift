import CoreGraphics
import CoreImage
import Foundation

/// One picture out of a session's video, for the screens where the player points at something.
struct VideoStill: @unchecked Sendable {
    let image: CGImage
    /// Host time of the frame that was really shown.
    let time: Double

    static func load(_ url: URL, at host: Double, frames: [Double]) async throws -> VideoStill {
        guard let start = frames.first else { throw VideoFrameReader.Failure.noVideo }
        let frame = try await VideoFrameReader(url: url).keyFrame(near: max(0, host - start))
        guard let image = CIContext().createCGImage(frame.image, from: frame.image.extent) else { throw VideoFrameReader.Failure.noVideo }
        return VideoStill(image: image, time: FrameSchedule.nearest(start + frame.time, in: frames) ?? start + frame.time)
    }

    func people() throws -> [CGRect] {
        let picture = CIImage(cgImage: image)
        return try PersonDetector().detect(in: picture, regions: PersonDetector.everywhere(picture.extent.size))
    }
}
