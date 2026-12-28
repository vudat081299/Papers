import CoreGraphics

/// Two fingers on the picture. Points are measured from its centre.
struct PictureZoom: Equatable, Sendable {
    static let largest: CGFloat = 5
    static let doubleTap: CGFloat = 2.5

    private(set) var scale: CGFloat = 1
    private(set) var offset: CGSize = .zero

    var isOn: Bool { scale > 1.01 }

    /// What is under the fingers stays there.
    func pinched(by factor: CGFloat, at point: CGPoint, in size: CGSize) -> PictureZoom {
        var result = self
        result.scale = min(Self.largest, max(1, scale * factor))
        let growth: CGFloat = result.scale / scale
        result.offset.width = point.x - (point.x - offset.width) * growth
        result.offset.height = point.y - (point.y - offset.height) * growth
        return result.kept(in: size)
    }

    func moved(by step: CGSize, in size: CGSize) -> PictureZoom {
        var result = self
        result.offset.width += step.width
        result.offset.height += step.height
        return result.kept(in: size)
    }

    /// No edge of the picture comes inside the frame.
    private func kept(in size: CGSize) -> PictureZoom {
        let room = CGSize(width: size.width * (scale - 1) / 2, height: size.height * (scale - 1) / 2)
        var result = self
        result.offset.width = min(room.width, max(-room.width, offset.width))
        result.offset.height = min(room.height, max(-room.height, offset.height))
        return result
    }
}
