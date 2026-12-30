import CoreGraphics
import UIKit
import Vision

/// Compares two stills of the court. Heavy for a moment, so it runs apart from the camera and only now and then.
enum PictureMatch {
    static func compare(_ old: CGImage, _ new: CGImage) async -> CameraShift {
        let pair = Pair(old: old, new: new)
        return await Task.detached(priority: .utility) { shift(pair) }.value
    }

    /// Pictures never change once they are made.
    private struct Pair: @unchecked Sendable {
        let old: CGImage
        let new: CGImage
    }

    private static func shift(_ pair: Pair) -> CameraShift {
        guard pair.old.width == pair.new.width, pair.old.height == pair.new.height else { return .unknown }
        let request = VNHomographicImageRegistrationRequest(targetedCGImage: pair.new, options: [:])
        do {
            try VNImageRequestHandler(cgImage: pair.old, options: [:]).perform([request])
        } catch {
            Log.fail(.capture, "compare two pictures", error)
            return .unknown
        }
        guard let warp = request.results?.first?.warpTransform else { return .unknown }
        // Stored column by column.
        let rows = [warp.columns.0.x, warp.columns.1.x, warp.columns.2.x, warp.columns.0.y, warp.columns.1.y, warp.columns.2.y,
                    warp.columns.0.z, warp.columns.1.z, warp.columns.2.z].map(Double.init)
        return CameraShift(warp: rows, width: Double(pair.new.width), height: Double(pair.new.height))
    }
}

extension CGImage {
    var jpeg: Data? { UIImage(cgImage: self).jpegData(compressionQuality: 0.8) }

    static func decoded(_ data: Data) -> CGImage? { UIImage(data: data)?.cgImage }
}
