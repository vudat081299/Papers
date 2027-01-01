import CoreGraphics

/// A wide picture inside a frame of any shape, brought closer or moved with the fingers. Points are measured from the centre of the frame.
struct PictureZoom: Equatable, Sendable {
    static let largest: CGFloat = 5
    static let doubleTap: CGFloat = 2.5

    /// 1 shows the whole picture.
    private(set) var scale: CGFloat = 1
    private(set) var offset: CGSize = .zero

    var isOn: Bool { scale > 1.01 }

    /// As close as `focus` allows, and without empty ground around the picture.
    static func on(_ focus: PictureFocus, in size: CGSize) -> PictureZoom {
        let picture = whole(in: size)
        guard picture.width > 0, focus.box.width > 0, focus.box.height > 0 else { return PictureZoom() }
        let filling = max(size.width / picture.width, size.height / picture.height)
        let fitting = min(size.width / (picture.width * focus.box.width), size.height / (picture.height * focus.box.height))
        var result = PictureZoom()
        result.scale = min(largest, max(filling, fitting, 1))
        result.offset.width = (0.5 - focus.box.midX) * picture.width * result.scale
        result.offset.height = (0.5 - focus.box.midY) * picture.height * result.scale
        return result.kept(in: size)
    }

    /// What is under the fingers stays there.
    func pinched(by factor: CGFloat, at point: CGPoint, in size: CGSize) -> PictureZoom {
        var result = self
        result.scale = min(Self.largest, max(1, scale * factor))
        let growth: CGFloat = result.scale / scale
        result.offset.width = point.x - (point.x - offset.width) * growth
        result.offset.height = point.y - (point.y - offset.height) * growth
        return result.kept(in: size)
    }

    func pinched(by pinch: PicturePinch, in size: CGSize) -> PictureZoom { pinched(by: pinch.factor, at: pinch.point, in: size) }

    func moved(by step: CGSize, in size: CGSize) -> PictureZoom {
        var result = self
        result.offset.width += step.width
        result.offset.height += step.height
        return result.kept(in: size)
    }

    /// The videos are 16:9.
    private static func whole(in size: CGSize) -> CGSize {
        let width = min(size.width, size.height * 16 / 9)
        return CGSize(width: width, height: width * 9 / 16)
    }

    /// No edge of the picture comes inside the frame, and a side that is smaller than the frame stays in the middle.
    private func kept(in size: CGSize) -> PictureZoom {
        let picture = Self.whole(in: size)
        let room = CGSize(width: max(0, picture.width * scale - size.width) / 2, height: max(0, picture.height * scale - size.height) / 2)
        var result = self
        result.offset.width = min(room.width, max(-room.width, offset.width))
        result.offset.height = min(room.height, max(-room.height, offset.height))
        return result
    }
}

/// Two fingers on a picture.
struct PicturePinch: Equatable, Sendable {
    private(set) var factor: CGFloat = 1
    /// From the centre of the frame.
    private(set) var point = CGPoint.zero

    init() {}

    /// `place`: in the frame, from its corner.
    init(_ factor: CGFloat, at place: CGPoint, in size: CGSize) {
        self.factor = factor
        point = CGPoint(x: place.x - size.width / 2, y: place.y - size.height / 2)
    }
}

/// How the picture is shown now.
enum PictureFraming: Equatable, Sendable {
    case whole
    /// On the focus of the screen, or on the middle when it has none.
    case close
    /// Where the fingers left it.
    case free(PictureZoom)

    init(_ zoom: PictureZoom) { self = zoom.isOn ? .free(zoom) : .whole }

    func zoom(on focus: PictureFocus?, in size: CGSize) -> PictureZoom {
        switch self {
        case .whole: return PictureZoom()
        case .close: return focus.map { PictureZoom.on($0, in: size) } ?? PictureZoom().pinched(by: PictureZoom.doubleTap, at: .zero, in: size)
        case .free(let zoom): return zoom
        }
    }
}
