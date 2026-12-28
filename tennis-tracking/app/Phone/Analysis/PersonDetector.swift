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
        var found: [(box: CGRect, confidence: Float)] = []
        for region in regions where goesOn() { found += try detect(in: image, region: region) }
        return Self.withoutDuplicates(found)
    }

    private func detect(in image: CIImage, region: CGRect) throws -> [(box: CGRect, confidence: Float)] {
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
            let box = CGRect(x: area.minX + b.minX * area.width, y: area.minY + (1 - b.maxY) * area.height,
                             width: b.width * area.width, height: b.height * area.height)
            return (box, person.confidence)
        }
    }

    /// The same person seen in two overlapping regions; the cut-off copy is dropped too.
    private static func withoutDuplicates(_ found: [(box: CGRect, confidence: Float)]) -> [CGRect] {
        var kept: [CGRect] = []
        for candidate in found.sorted(by: { $0.box.width * $0.box.height > $1.box.width * $1.box.height }) {
            let area = candidate.box.width * candidate.box.height
            let isCopy = kept.contains { other in
                let overlap = other.intersection(candidate.box)
                return !overlap.isNull && overlap.width * overlap.height > 0.6 * area
            }
            if !isCopy { kept.append(candidate.box) }
        }
        return kept
    }

    /// Whole frame plus overlapping tiles, for finding someone anew.
    static func everywhere(_ size: CGSize) -> [CGRect] {
        var regions = [CGRect(origin: .zero, size: size)]
        let (w, h) = (size.width / 2, size.height / 2)
        for column in 0..<3 {
            for row in 0..<3 { regions.append(CGRect(x: CGFloat(column) * w / 2, y: CGFloat(row) * h / 2, width: w, height: h)) }
        }
        return regions
    }

    /// Two areas around where the player was last seen, to be tried in this order. Vision finds a person who fills about
    /// a third of the picture best, and some poses only when they fill more of it.
    static func around(_ box: CGRect, in size: CGSize) -> [CGRect] {
        [3.2, 2.2].map { area(box, times: $0, in: size) }
    }

    /// A smaller person needs a smaller area.
    private static func area(_ box: CGRect, times factor: CGFloat, in size: CGSize) -> CGRect {
        let height = min(size.height, max(400, box.height * factor))
        let width = min(size.width, max(500, height * 1.25))
        let x = min(max(0, box.midX - width / 2), size.width - width)
        let y = min(max(0, box.midY - height / 2), size.height - height)
        return CGRect(x: x, y: y, width: width, height: height)
    }
}
