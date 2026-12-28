import CoreGraphics

/// Where the camera's picture stands on the display. Always 16:9, so that the lines drawn on it fit.
struct PicturePlace: Equatable, Sendable {
    /// Without the notch, the home bar and the like.
    let safe: CGRect
    let display: CGSize

    /// The words next to the picture: a fixed share of the display, between what a long word needs and what a sentence needs.
    var panelWidth: CGFloat { min(280, max(224, display.width * 0.3)) }
    static let gap: CGFloat = 20

    /// The whole picture is seen, because the player aims the phone by its edges.
    func beside() -> CGRect {
        let right = max(Self.gap, display.width - safe.maxX)
        let width = min(display.width - right - panelWidth - Self.gap, display.height * 16 / 9)
        let height = width * 9 / 16
        return CGRect(x: 0, y: (display.height - height) / 2, width: width, height: height)
    }

    /// Fills a display on its side; the edges that do not fit are only hidden, not left out of the film.
    func behind() -> CGRect {
        let width = max(display.width, display.height * 16 / 9)
        let height = width * 9 / 16
        return CGRect(x: (display.width - width) / 2, y: (display.height - height) / 2, width: width, height: height)
    }

    /// Across the top of an upright phone.
    func above() -> CGRect { CGRect(x: 0, y: safe.minY, width: display.width, height: display.width * 9 / 16) }
}
