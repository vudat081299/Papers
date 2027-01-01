import SwiftUI

/// Magnified view of the picture under the finger, with a cross at the exact point.
@MainActor
struct Loupe: View {
    let image: CGImage
    /// Pixel in the middle of the loupe.
    let center: CGPoint
    private let diameter: CGFloat = 140
    /// Pixels of the picture across the loupe.
    private let span: CGFloat = 70

    var body: some View {
        Canvas { context, size in
            let scale = size.width / span
            context.scaleBy(x: scale, y: scale)
            context.translateBy(x: span / 2 - center.x, y: span / 2 - center.y)
            context.draw(Image(decorative: image, scale: 1), in: CGRect(x: 0, y: 0, width: image.width, height: image.height))
        }
        .overlay {
            ZStack {
                Rectangle().frame(width: 1, height: diameter)
                Rectangle().frame(width: diameter, height: 1)
            }
            .foregroundStyle(Palette.ball)
        }
        .frame(width: diameter, height: diameter)
        .background(.black)
        .clipShape(Circle())
        .overlay(Circle().strokeBorder(.white, lineWidth: 3))
        .shadow(radius: 6)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}
