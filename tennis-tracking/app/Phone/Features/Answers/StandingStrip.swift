import SwiftUI

/// Where the player stood for balls in (dot) and for misses (cross), on one strip of ground: the court at the left, the baseline, and what lies behind it.
/// The pale bars hold the middle half of the strokes.
@MainActor
struct StandingStrip: View {
    let places: EarlyLook.Places

    var body: some View {
        Canvas { context, size in
            let baseline = size.width * share(0)
            let court = CGRect(x: 0, y: 0, width: baseline, height: size.height)
            context.fill(Path(roundedRect: court, cornerRadius: 8, style: .continuous), with: .color(Palette.sunken))
            context.fill(Path(CGRect(x: baseline - 1, y: 0, width: 2, height: size.height)), with: .color(Palette.ink))
            spread(places.landed, Palette.jade, at: size.height * 0.3, &context, size)
            spread(places.missed, Palette.coral, at: size.height * 0.7, &context, size)
            let landed = CGPoint(x: size.width * share(places.landed.depth), y: size.height * 0.3)
            context.fill(Path(ellipseIn: CGRect(x: landed.x - 7, y: landed.y - 7, width: 14, height: 14)), with: .color(Palette.jade))
            let missed = CGPoint(x: size.width * share(places.missed.depth), y: size.height * 0.7)
            context.stroke(cross(missed), with: .color(Palette.coral), style: StrokeStyle(lineWidth: 3.2, lineCap: .round))
        }
        .accessibilityHidden(true)
    }

    private func spread(_ place: EarlyLook.Place, _ color: Color, at height: CGFloat, _ context: inout GraphicsContext, _ size: CGSize) {
        let start = size.width * share(place.half.lowerBound)
        let end = size.width * share(place.half.upperBound)
        let bar = CGRect(x: start, y: height - 4.5, width: max(9, end - start), height: 9)
        context.fill(Path(roundedRect: bar, cornerRadius: 4.5), with: .color(color.opacity(0.35)))
    }

    private func cross(_ centre: CGPoint) -> Path {
        Path { path in
            path.move(to: CGPoint(x: centre.x - 5, y: centre.y - 5))
            path.addLine(to: CGPoint(x: centre.x + 5, y: centre.y + 5))
            path.move(to: CGPoint(x: centre.x + 5, y: centre.y - 5))
            path.addLine(to: CGPoint(x: centre.x - 5, y: centre.y + 5))
        }
    }

    /// Both share one scale, so they can be compared.
    private func share(_ depth: Double) -> CGFloat {
        let low = min(-1.5, places.landed.half.lowerBound - 0.5, places.missed.half.lowerBound - 0.5)
        let high = max(3, places.landed.half.upperBound + 0.5, places.missed.half.upperBound + 0.5)
        return CGFloat((depth - low) / (high - low))
    }
}
