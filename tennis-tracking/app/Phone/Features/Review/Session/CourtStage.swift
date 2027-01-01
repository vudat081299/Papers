import CoreGraphics
import TennisCore

/// Where metres of the court land on the dark top of a page, and where the preview of a stroke has room.
struct CourtStage: Equatable, Sendable {
    let size: CGSize
    let window: CourtMap.Window
    /// Points for one metre.
    let metre: CGFloat

    /// The whole window fits, whichever side is the tighter one.
    init(_ window: CourtMap.Window, in size: CGSize) {
        self.size = size
        self.window = window
        let wide: CGFloat = size.width / CGFloat(Court.width + 2 * window.beside)
        let high: CGFloat = size.height / CGFloat(window.behind + window.ahead)
        metre = min(wide, high)
    }

    private var left: CGFloat { (size.width - CGFloat(Court.width) * metre) / 2 }
    private var baseline: CGFloat { size.height - CGFloat(window.behind) * metre }

    func place(_ point: Point2) -> CGPoint { CGPoint(x: left + CGFloat(point.y) * metre, y: baseline - CGFloat(point.x) * metre) }

    func point(at place: CGPoint) -> Point2 { Point2(x: Double((baseline - place.y) / metre), y: Double((place.x - left) / metre)) }

    /// Above the stroke at the far end of the court, where few are hit, or below it for a stroke that is there itself.
    func preview(_ box: CGSize, for stroke: CGPoint) -> CGRect {
        let margin: CGFloat = 12
        let x: CGFloat = min(max(stroke.x - box.width / 2, margin), size.width - box.width - margin)
        let isAbove = stroke.y > margin + box.height + 24
        return CGRect(x: x, y: isAbove ? margin : size.height - box.height - margin, width: box.width, height: box.height)
    }
}
