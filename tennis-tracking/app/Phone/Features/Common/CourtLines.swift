import SwiftUI
import TennisCore

/// Court lines over a picture. `points` are ends of lines in 0…1 units of the picture.
@MainActor
struct CourtLines: View {
    let lines: [(Point2, Point2)]
    var dashed = false
    var color: Color = .yellow

    var body: some View {
        Canvas { context, size in
            var path = Path()
            for (a, b) in lines {
                path.move(to: CGPoint(x: a.x * size.width, y: a.y * size.height))
                path.addLine(to: CGPoint(x: b.x * size.width, y: b.y * size.height))
            }
            let style = StrokeStyle(lineWidth: 2, lineCap: .round, dash: dashed ? [8, 6] : [])
            context.stroke(path, with: .color(.black.opacity(0.35)), style: StrokeStyle(lineWidth: 4, lineCap: .round, dash: dashed ? [8, 6] : []))
            context.stroke(path, with: .color(color), style: style)
        }
        .clipped()
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }

    /// Lines drawn back through a calibration. Only parts whose two ends are in front of the camera.
    static func projected(_ homography: Homography, width: Double, height: Double) -> [(Point2, Point2)] {
        // Short pieces, so a line that runs past the camera still shows its visible part.
        return Court.lines.flatMap { a, b -> [(Point2, Point2)] in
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
        return projected(homography, width: record.imageWidth, height: record.imageHeight)
    }
}
