import Foundation

enum CameraLens: String, CaseIterable, Sendable {
    case ultraWide, wide

    var title: String { self == .wide ? "1×" : "0,5×" }

    /// Tangent of half the horizontal angle: 68° at 1×, 104° at 0.5×.
    var halfWidth: Double { self == .wide ? 0.6745 : 0.6745 / 0.53 }

    /// The same for a picture of which only the lens is known.
    func focal(width: Double) -> Double { width / 2 / halfWidth }
    /// In pixels of a picture. `angle`: horizontal, in degrees, as the camera reports it.
    static func focal(angle: Double, width: Double) -> Double { width / 2 / tan(angle * .pi / 360) }
}
