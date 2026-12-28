import CoreImage

extension FramingCheck {
    static func run(_ snapshot: Snapshot, lens: CameraLens) throws -> FramingCheck {
        let image = CIImage(cgImage: snapshot.image)
        let size = image.extent.size
        let people = try PersonDetector().detect(in: image, regions: PersonDetector.everywhere(size)).sorted { $0.height > $1.height }
        return FramingCheck(heights: people.map { Double($0.height / size.height) },
                            feetCut: people.first.map { $0.maxY > size.height * 0.99 } ?? false, lens: lens)
    }
}
