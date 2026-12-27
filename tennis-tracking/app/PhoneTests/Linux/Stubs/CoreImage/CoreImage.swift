import Foundation

public final class CIImage {
    public let extent: CGRect
    public let time: Double
    public init(extent: CGRect, time: Double) {
        self.extent = extent
        self.time = time
    }
}
