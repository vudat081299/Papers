import SwiftUI

/// What a button on a dial does; decides its colours.
enum DialButtonRole {
    /// `onAlarm`: over red or amber light, where jade would flicker.
    case main, quiet, stop, onAlarm

    fileprivate var fill: Color {
        switch self {
        case .main: return Palette.accent
        case .quiet: return Palette.sunken
        case .stop: return Palette.nightCoral
        case .onAlarm: return Palette.onNight
        }
    }

    fileprivate var ink: Color {
        switch self {
        case .main: return Palette.onAccent
        case .quiet: return Palette.accent
        case .stop: return Palette.onNightCoral
        case .onAlarm: return Palette.nightInk
        }
    }

    /// In Always On, where only the outline of a button is left.
    fileprivate var outline: Color { self == .quiet ? Palette.faint : fill }
}

/// The large button in the middle of a dial, to be hit without looking. It gets smaller when the dial has less room.
struct RoundButtonStyle: ButtonStyle {
    var role = DialButtonRole.main
    /// On the 46 mm Watch.
    let diameter: CGFloat

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.title.bold())
            .padding(Space.s)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .modifier(DialButtonFace(shape: Circle(), role: role, isPressed: configuration.isPressed))
            .aspectRatio(1, contentMode: .fit)
            .frame(maxWidth: diameter * ScreenLayout.scale, maxHeight: diameter * ScreenLayout.scale)
    }
}

/// The button among the lines of a dial. The finger may miss it by a little.
struct PillButtonStyle: ButtonStyle {
    var role = DialButtonRole.main

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline.bold())
            .padding(.horizontal, Space.m)
            .frame(minHeight: 32 * ScreenLayout.scale)
            .modifier(DialButtonFace(shape: Capsule(), role: role, isPressed: configuration.isPressed))
            .contentShape(Rectangle().inset(by: -Space.s))
    }
}

/// A view of its own: a style does not hear of Always On.
private struct DialButtonFace<Outline: InsettableShape>: ViewModifier {
    let shape: Outline
    let role: DialButtonRole
    let isPressed: Bool
    @Environment(\.isLuminanceReduced) private var isDimmed
    @Environment(\.isEnabled) private var isEnabled

    func body(content: Content) -> some View {
        content
            .foregroundStyle(ink)
            .background(isDimmed ? .clear : isEnabled ? role.fill : Palette.sunken, in: shape)
            .overlay { shape.strokeBorder(isDimmed ? role.outline.opacity(0.5) : .clear, lineWidth: 2) }
            .opacity(isPressed ? 0.7 : 1)
    }

    private var ink: Color {
        if isDimmed { return role.outline.opacity(0.78) }
        return isEnabled ? role.ink : Palette.faint
    }
}

/// Mark on a dial. A tap anywhere else on the face does the same, see `PlayPage`.
struct MarkButton: View {
    let count: Int
    var role = DialButtonRole.main
    let mark: () -> Void

    var body: some View {
        Button("Mark", action: mark)
            .buttonStyle(PillButtonStyle(role: role))
            .doubleTapped()
            .accessibilityValue("Đã đánh dấu \(count) lần")
            .accessibilityHint("Đánh dấu cú vừa đánh")
    }
}

extension View {
    /// Two fingers tapped together do the same as this button, on the watches that can feel it.
    @ViewBuilder
    func doubleTapped() -> some View {
        if #available(watchOS 11, *) {
            handGestureShortcut(.primaryAction)
        } else {
            self
        }
    }
}
