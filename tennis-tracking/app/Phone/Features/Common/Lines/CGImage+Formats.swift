import TennisCore
import UIKit

extension CGImage {
    var jpeg: Data? { UIImage(cgImage: self).jpegData(compressionQuality: 0.8) }

    var gray: GrayPicture? {
        var pixels = [UInt8](repeating: 0, count: width * height)
        let isDrawn = pixels.withUnsafeMutableBytes { bytes in
            guard let context = CGContext(data: bytes.baseAddress, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width,
                                          space: CGColorSpaceCreateDeviceGray(), bitmapInfo: CGImageAlphaInfo.none.rawValue) else { return false }
            context.draw(self, in: CGRect(x: 0, y: 0, width: width, height: height))
            return true
        }
        return isDrawn ? GrayPicture(width: width, height: height, pixels: pixels) : nil
    }

    static func decoded(_ data: Data) -> CGImage? { UIImage(data: data)?.cgImage }
}
