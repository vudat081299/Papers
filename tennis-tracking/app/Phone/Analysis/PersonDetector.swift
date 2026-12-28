import CoreImage
import Vision

/// People in one frame, as boxes in pixels with the origin at the top left.
struct PersonDetector {
    private let context = CIContext(options: [.cacheIntermediates: false])
    /// Vision misses people shorter than about a third of the picture, so small regions are enlarged first.
    private static let targetHeight: CGFloat = 960
    private static let minimumConfidence: Float = 0.4

    /// Stops between two regions once `goesOn` says no.
    func detect(in image: CIImage, regions: [CGRect], while goesOn: () -> Bool = { true }) throws -> [CGRect] {
        try PersonBoxes.people(in: image.extent.size, regions: regions) { goesOn() ? try detect(in: image, region: $0) : [] }
    }

    private func detect(in image: CIImage, region: CGRect) throws -> [CGRect] {
        let size = image.extent.size
        let area = region.intersection(CGRect(origin: .zero, size: size)).integral
        guard area.width >= 32, area.height >= 32 else { return [] }
        // Core Image counts from the bottom left.
        let flipped = CGRect(x: image.extent.minX + area.minX, y: image.extent.minY + size.height - area.maxY, width: area.width, height: area.height)
        let scale = max(1, Self.targetHeight / area.height)
        let crop = image.cropped(to: flipped)
            .transformed(by: CGAffineTransform(translationX: -flipped.minX, y: -flipped.minY))
            .transformed(by: CGAffineTransform(scaleX: scale, y: scale))
        guard let picture = context.createCGImage(crop, from: crop.extent) else { return [] }
        let request = VNDetectHumanRectanglesRequest()
        request.upperBodyOnly = false
        try VNImageRequestHandler(cgImage: picture, options: [:]).perform([request])
        return (request.results ?? []).filter { $0.confidence >= Self.minimumConfidence }.map { person in
            let b = person.boundingBox
            return CGRect(x: area.minX + b.minX * area.width, y: area.minY + (1 - b.maxY) * area.height,
                          width: b.width * area.width, height: b.height * area.height)
        }
    }
}
