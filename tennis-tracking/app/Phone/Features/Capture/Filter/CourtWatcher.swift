@preconcurrency import AVFoundation
import CoreImage

/// Looks for people in the picture about once a second, beside the filming. One look at a time.
final class CourtWatcher: @unchecked Sendable {
    static let interval = 1.0

    private struct Picture: @unchecked Sendable { let pixels: CVPixelBuffer }

    private let queue = DispatchQueue(label: "capture.look", qos: .utility)
    private let detector = PersonDetector()
    /// Where somebody was last seen: most often they are still near.
    private var last: CGRect?

    /// Filming comes first on a hot phone. The sound then decides alone.
    static var isRested: Bool { ProcessInfo.processInfo.thermalState.rawValue < ProcessInfo.ThermalState.serious.rawValue }

    /// `nil` when the look failed. Answers on a queue of its own.
    func look(at pixels: CVPixelBuffer, then: @escaping @Sendable (Bool?) -> Void) {
        let picture = Picture(pixels: pixels)
        queue.async { then(try? self.seesSomebody(CIImage(cvPixelBuffer: picture.pixels))) }
    }

    private func seesSomebody(_ image: CIImage) throws -> Bool {
        let size = image.extent.size
        // Vision misses small people in the whole picture, so nobody is said to be away before every part was enlarged.
        let regions = (last.map { Array(PersonBoxes.around($0, in: size).prefix(1)) } ?? []) + PersonBoxes.everywhere(size)
        for region in regions {
            if let person = try autoreleasepool(invoking: { try detector.detect(in: image, regions: [region]).first }) {
                last = person
                return true
            }
        }
        last = nil
        return false
    }
}
