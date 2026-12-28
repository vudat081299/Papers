import SwiftUI

/// To the stroke before or after: words under the picture, only the arrow on top of it.
@MainActor
struct PagerButton: View {
    enum Direction { case previous, next }

    let direction: Direction
    let isOnPicture: Bool
    let action: () -> Void

    init(_ direction: Direction, isOnPicture: Bool = false, action: @escaping () -> Void) {
        self.direction = direction
        self.isOnPicture = isOnPicture
        self.action = action
    }

    private var title: String { direction == .previous ? "Cú trước" : "Cú sau" }

    var body: some View {
        Button(action: action) {
            if isOnPicture {
                arrow.frame(width: 54, height: Touch.small)
                    .background(Palette.surface.opacity(0.8), in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
            } else {
                HStack(spacing: 6) {
                    if direction == .previous { arrow }
                    Text(title)
                    if direction == .next { arrow }
                }
            }
        }
        .buttonStyle(.text)
        .accessibilityLabel(title)
    }

    private var arrow: some View { Image(systemName: direction == .previous ? "chevron.left" : "chevron.right").fontWeight(.bold) }
}
