import Foundation

enum CameraLens: String, CaseIterable, Sendable {
    case ultraWide, wide

    var title: String { self == .wide ? "1×" : "0,5×" }

    /// Tangent of half the horizontal angle: 68° at 1×, 104° at 0.5×.
    var halfWidth: Double { self == .wide ? 0.6745 : 0.6745 / 0.53 }
}
