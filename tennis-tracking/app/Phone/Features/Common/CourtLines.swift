import SwiftUI
import TennisCore

/// Court lines over a picture, with a dark rim so that they show on grass, clay and hard courts. `lines` are ends of lines in 0…1 units of the picture.
@MainActor
struct CourtLines: View {
    let lines: [(Point2, Point2)]
    /// Where the lines should come, not where they are.
    var isGuide = false
    /// Crossings that were marked, in the same units.
    var taps: [Point2] = []

    var body: some View {
        Canvas { context, size in
            var path = Path()
            for (a, b) in lines {
                path.move(to: CGPoint(x: a.x * size.width, y: a.y * size.height))
                path.addLine(to: CGPoint(x: b.x * size.width, y: b.y * size.height))
            }
            let dash: [CGFloat] = isGuide ? [8, 6] : []
            context.stroke(path, with: .color(.black.opacity(0.55)), style: StrokeStyle(lineWidth: isGuide ? 3.5 : 5, lineCap: .round, dash: dash))
            context.stroke(path, with: .color(isGuide ? .white : Palette.ball), style: StrokeStyle(lineWidth: isGuide ? 2 : 2.5, lineCap: .round, dash: dash))
            for tap in taps {
                let dot = Path(ellipseIn: CGRect(x: tap.x * size.width - 4, y: tap.y * size.height - 4, width: 8, height: 8))
                context.fill(dot, with: .color(.white))
                context.stroke(dot, with: .color(Palette.ball), lineWidth: 2.5)
            }
        }
        .clipped()
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    /// Lines drawn back through a calibration. Only parts whose two ends are in front of the camera.
    /// `isWhole`: with the opponent's half. Lines marked on the player's half alone say little about it.
    static func projected(_ homography: Homography, width: Double, height: Double, isWhole: Bool = true) -> [(Point2, Point2)] {
        // Short pieces, so a line that runs past the camera still shows its visible part.
        return (isWhole ? Court.lines : Court.nearLines).flatMap { a, b -> [(Point2, Point2)] in
            (0..<24).compactMap { step in
                let ends = [Double(step) / 24, Double(step + 1) / 24].map { t in
                    Point2(x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t)
                }
                guard ends.allSatisfy(homography.isInFront(court:)) else { return nil }
                let image = ends.map(homography.toImage)
                return (Point2(x: image[0].x / width, y: image[0].y / height), Point2(x: image[1].x / width, y: image[1].y / height))
            }
        }
    }

    static func projected(_ record: CalibrationRecord) -> [(Point2, Point2)] {
        guard let homography = Homography(m: record.homography) else { return [] }
        return projected(homography, width: record.imageWidth, height: record.imageHeight, isWhole: record.fitsFarHalf)
    }

    static func taps(_ record: CalibrationRecord) -> [Point2] {
        record.points.map { Point2(x: $0.px / record.imageWidth, y: $0.py / record.imageHeight) }
    }
}
