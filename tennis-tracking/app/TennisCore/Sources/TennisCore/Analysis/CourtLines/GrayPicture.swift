/// One picture in grey levels, row by row from the top left. The centre of a pixel is at whole numbers.
public struct GrayPicture: Sendable {
    public let width, height: Int
    let pixels: [UInt8]

    /// `nil` when the pixels do not fill the picture, or it is too small to hold a line.
    public init?(width: Int, height: Int, pixels: [UInt8]) {
        guard width >= 40, height >= 40, pixels.count == width * height else { return nil }
        self.width = width; self.height = height; self.pixels = pixels
    }

    var size: SIMD2<Double> { [Double(width), Double(height)] }
}
