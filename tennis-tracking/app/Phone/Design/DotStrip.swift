import SwiftUI

/// One number among earlier ones, as dots on a line. For the dark top of a page.
@MainActor
struct DotStrip: View {
    /// `nil`: only the earlier ones.
    let value: Double?
    let earlier: [Double]
    let range: ClosedRange<Double>

    var body: some View {
        Canvas { context, size in
            let radius: CGFloat = 8
            let middle = size.height / 2
            func dot(_ value: Double, _ radius: CGFloat) -> Path {
                let share = (value - range.lowerBound) / (range.upperBound - range.lowerBound)
                let x = 8 + (size.width - 16) * CGFloat(min(1, max(0, share)))
                return Path(ellipseIn: CGRect(x: x - radius, y: middle - radius, width: radius * 2, height: radius * 2))
            }
            context.fill(Path(CGRect(x: 0, y: middle - 1, width: size.width, height: 2)), with: .color(Palette.nightGlass))
            // See-through, so that two sessions alike look darker than one.
            for value in earlier { context.fill(dot(value, 5), with: .color(Palette.onNight.opacity(0.4))) }
            guard let value else { return }
            context.fill(dot(value, radius + 2), with: .color(Palette.onNight))
            context.fill(dot(value, radius), with: .color(Palette.nightJade))
        }
        .accessibilityHidden(true)
    }
}
