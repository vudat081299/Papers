import SwiftUI

/// The three filled buttons. A screen has one of them; everything else is `SecondaryButtonStyle` or plain text.
struct PrimaryButtonStyle: ButtonStyle {
    enum Role { case indoor, field, stop }
    var role: Role = .indoor
    @Environment(\.isEnabled) private var isEnabled

    private var fill: Color {
        guard isEnabled else { return Palette.sunken }
        switch role {
        case .indoor, .field: return Palette.accent
        case .stop: return Palette.stop
        }
    }

    private var ink: Color {
        guard isEnabled else { return Palette.faint }
        switch role {
        case .indoor, .field: return Palette.onAccent
        case .stop: return .white
        }
    }

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(role == .indoor ? .headline : .title2.bold())
            .multilineTextAlignment(.center)
            .foregroundStyle(ink)
            .padding(.vertical, Space.s)
            .frame(maxWidth: .infinity, minHeight: role == .indoor ? Touch.button : Touch.field)
            .padding(.horizontal, Space.l)
            .background(fill, in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
            .contentShape(Rectangle())
            .opacity(configuration.isPressed ? 0.75 : 1)
    }
}

/// White with an edge, like the second button of the web pages.
struct SecondaryButtonStyle: ButtonStyle {
    var tint: Color = Palette.ink
    var minHeight = Touch.button
    @Environment(\.isEnabled) private var isEnabled
    private let shape = RoundedRectangle(cornerRadius: Radius.button, style: .continuous)

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .multilineTextAlignment(.center)
            .foregroundStyle(isEnabled ? tint : Palette.faint)
            .padding(.vertical, Space.s)
            .frame(maxWidth: .infinity, minHeight: minHeight)
            .padding(.horizontal, Space.l)
            .background(isEnabled ? Palette.surface : Palette.sunken, in: shape)
            .overlay { shape.strokeBorder(isEnabled ? Palette.outline : .clear, lineWidth: 1) }
            .contentShape(Rectangle())
            .opacity(configuration.isPressed ? 0.7 : 1)
    }
}

/// A text button whose whole 44-point row can be tapped.
struct TextButtonStyle: ButtonStyle {
    var tint: Color = Palette.accent
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(isEnabled ? tint : Palette.faint)
            .frame(minHeight: Touch.small)
            .contentShape(Rectangle())
            .opacity(configuration.isPressed ? 0.6 : 1)
    }
}

extension ButtonStyle where Self == PrimaryButtonStyle {
    static var primary: PrimaryButtonStyle { PrimaryButtonStyle() }
    static var field: PrimaryButtonStyle { PrimaryButtonStyle(role: .field) }
    static var stop: PrimaryButtonStyle { PrimaryButtonStyle(role: .stop) }
}

extension ButtonStyle where Self == SecondaryButtonStyle {
    static var secondary: SecondaryButtonStyle { SecondaryButtonStyle() }
    static func secondary(_ tint: Color, minHeight: CGFloat = Touch.button) -> SecondaryButtonStyle { SecondaryButtonStyle(tint: tint, minHeight: minHeight) }
}

extension ButtonStyle where Self == TextButtonStyle {
    static var text: TextButtonStyle { TextButtonStyle() }
    static func text(_ tint: Color) -> TextButtonStyle { TextButtonStyle(tint: tint) }
}
