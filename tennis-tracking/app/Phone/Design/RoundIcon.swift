import SwiftUI

extension View {
    /// The round ground of a small button on a dark page. `overPicture`: dark enough for a bright one behind it.
    func nightCircle(_ side: CGFloat = Touch.small, isOn: Bool = false, overPicture: Bool = false) -> some View {
        foregroundStyle(isOn ? Palette.nightInk : Palette.onNight)
            .frame(width: side, height: side)
            .background(isOn ? Palette.onNight : overPicture ? Palette.scrimPanel : .clear, in: Circle())
            .background(Palette.nightGlass, in: Circle())
            .contentShape(Circle())
    }
}

/// The face of a round button: close, more, settings.
@MainActor
struct RoundIcon: View {
    let symbol: String
    var overPicture = false

    init(_ symbol: String, overPicture: Bool = false) { (self.symbol, self.overPicture) = (symbol, overPicture) }

    // The circle does not grow with the text, so the sign may not either.
    var body: some View { Image(systemName: symbol).font(.system(size: 17, weight: .semibold)).nightCircle(overPicture: overPicture) }
}

/// The same, smaller, in a navigation bar with a dark ground.
@MainActor
struct BarIcon: View {
    let symbol: String

    init(_ symbol: String) { self.symbol = symbol }

    var body: some View { Image(systemName: symbol).font(.system(size: 15, weight: .bold)).nightCircle(36) }
}
