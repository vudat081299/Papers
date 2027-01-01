@preconcurrency import AVFoundation
import CoreImage

/// Looks for people in the picture now and then, beside the filming. One look at a time.
final class CourtWatcher: @unchecked Sendable {
    private struct Picture: @unchecked Sendable { let pixels: CVPixelBuffer }

    private let queue = DispatchQueue(label: "capture.look", qos: .utility)
    private let detector = PersonDetector()
    /// Where somebody was last seen: most often they are still near.
    private var last: CGRect?

    /// The people it came across, as shares of the picture from its top left: all of them only when they are large enough. `nil` when the look failed.
    /// Answers on a queue of its own.
    func look(at pixels: CVPixelBuffer, then: @escaping @Sendable ([CGRect]?) -> Void) {
        let picture = Picture(pixels: pixels)
        queue.async { then(try? self.people(in: CIImage(cvPixelBuffer: picture.pixels))) }
    }

    private func people(in image: CIImage) throws -> [CGRect] {
        let size = image.extent.size
        let near = last.map { Array(PersonBoxes.around($0, in: size).prefix(1)) } ?? []
        // Vision misses small people in the whole picture, so nobody is said to be away before every part was enlarged.
        var regions = PersonBoxes.everywhere(size)
        regions.insert(contentsOf: near, at: min(1, regions.count))
        for region in regions {
            let people = try autoreleasepool { try detector.detect(in: image, regions: [region]) }
            guard let first = people.first else { continue }
            last = first
            return people.map { CGRect(x: $0.minX / size.width, y: $0.minY / size.height, width: $0.width / size.width, height: $0.height / size.height) }
        }
        last = nil
        return []
    }
}
