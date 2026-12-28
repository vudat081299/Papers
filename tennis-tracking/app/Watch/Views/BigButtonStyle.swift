import SwiftUI

/// Fills the space it is given, to be hit without looking. Always On leaves the outline, which saves the battery and the screen.
struct BigButtonStyle: ButtonStyle {
    enum Role { case main, quiet, stop }
    var role = Role.main
    @Environment(\.isLuminanceReduced) private var isDimmed
    @Environment(\.isEnabled) private var isEnabled

    private let shape = RoundedRectangle(cornerRadius: 30, style: .continuous)

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.title.bold())
            .lineLimit(1)
            .minimumScaleFactor(0.5)
            .foregroundStyle(isDimmed ? outline.opacity(0.78) : ink)
            .padding(.horizontal, Space.m)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(isDimmed ? .clear : fill, in: shape)
            .overlay { shape.strokeBorder(isDimmed ? outline.opacity(0.5) : .clear, lineWidth: 2) }
            .contentShape(shape)
            .opacity(configuration.isPressed ? 0.7 : 1)
    }

    private var fill: Color {
        guard isEnabled else { return Palette.sunken }
        switch role {
        case .main: return Palette.ball
        case .quiet: return Palette.sunken
        case .stop: return Palette.stop
        }
    }

    private var ink: Color {
        guard isEnabled else { return Palette.faint }
        switch role {
        case .main: return Palette.onBall
        case .quiet: return Palette.ink
        case .stop: return .white
        }
    }

    private var outline: Color {
        switch role {
        case .main: return Palette.ball
        case .quiet: return Palette.faint
        case .stop: return Palette.danger
        }
    }
}

extension View {
    /// Uses the whole screen below the clock, with room at the right for the dots of the pages.
    func fillsScreen() -> some View {
        padding(.horizontal, 10)
            .padding(.bottom, Space.s)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .ignoresSafeArea(.container, edges: [.horizontal, .bottom])
    }
}
