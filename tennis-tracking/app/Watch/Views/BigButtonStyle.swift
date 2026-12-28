import SwiftUI

/// Fills the space it is given, to be hit without looking. Always On leaves the outline, which saves the battery and the screen.
struct BigButtonStyle: ButtonStyle {
    /// `onAlarm`: over a red or amber screen, where jade would flicker.
    enum Role { case main, quiet, stop, onAlarm }
    var role = Role.main

    func makeBody(configuration: Configuration) -> some View { BigButtonFace(configuration: configuration, role: role) }
}

/// A view of its own: a style does not hear of Always On.
private struct BigButtonFace: View {
    let configuration: ButtonStyleConfiguration
    let role: BigButtonStyle.Role
    @Environment(\.isLuminanceReduced) private var isDimmed
    @Environment(\.isEnabled) private var isEnabled

    private let shape = RoundedRectangle(cornerRadius: 30, style: .continuous)

    var body: some View {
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
        case .main: return Palette.accent
        case .quiet: return Palette.sunken
        case .stop: return Palette.stop
        case .onAlarm: return Palette.ink
        }
    }

    private var ink: Color {
        guard isEnabled else { return Palette.faint }
        switch role {
        case .main: return Palette.onAccent
        case .quiet: return Palette.ink
        case .stop: return .white
        case .onAlarm: return Palette.background
        }
    }

    private var outline: Color {
        switch role {
        case .main: return Palette.accent
        case .quiet: return Palette.faint
        case .stop: return Palette.danger
        case .onAlarm: return Palette.ink
        }
    }
}
