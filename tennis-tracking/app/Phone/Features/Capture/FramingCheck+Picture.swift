import CoreImage
import TennisCore

extension FramingCheck {
    static func run(_ snapshot: Snapshot, lens: CameraLens, place: CameraPlace) throws -> FramingCheck {
        let image = CIImage(cgImage: snapshot.image)
        let size = image.extent.size
        let people = try PersonDetector().detect(in: image, regions: PersonBoxes.everywhere(size)).sorted { $0.height > $1.height }
        return FramingCheck(heights: people.map { Double($0.height / size.height) },
                            feetCut: people.first.map { !PersonBoxes.showsFeet($0, in: size) } ?? false, lens: lens, place: place)
    }
}
