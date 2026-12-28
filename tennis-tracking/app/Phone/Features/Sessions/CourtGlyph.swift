import SwiftUI

/// Half a court seen from behind the baseline: for a session without a film, and with the phone in its corner on the first day.
@MainActor
struct CourtGlyph: View {
    var showsPhone = false

    var body: some View {
        Canvas { context, size in
            func place(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: x * size.width, y: y * size.height) }
            let court = Path { path in
                path.addLines([place(0.26, 0.14), place(0.74, 0.14), place(0.85, 0.72), place(0.15, 0.72)])
                path.closeSubpath()
            }
            let serviceLine = Path { path in
                path.move(to: place(0.21, 0.41))
                path.addLine(to: place(0.79, 0.41))
            }
            context.fill(court, with: .color(Palette.nightGlow))
            for line in [court, serviceLine] { context.stroke(line, with: .color(Palette.onNightFaint), lineWidth: 1.5) }
            if showsPhone {
                let phone = place(0.88, 0.85)
                context.fill(Path(ellipseIn: CGRect(x: phone.x - 5, y: phone.y - 5, width: 10, height: 10)), with: .color(Palette.onNight))
            }
        }
        .background(Palette.night)
        .accessibilityHidden(true)
    }
}
