import SwiftUI

/// The one filled button of a screen. `field` and `stop` are for the court: larger, and white on the picture of the camera.
struct PrimaryButtonStyle: ButtonStyle {
    enum Role { case indoor, compact, onNight, field, stop, delete }
    var role: Role = .indoor
    @Environment(\.isEnabled) private var isEnabled

    private var fill: Color {
        guard isEnabled else { return role == .indoor || role == .compact ? Palette.sunken : Palette.nightGlass }
        switch role {
        case .indoor, .compact: return Palette.accent
        case .onNight, .field, .stop: return .white
        case .delete: return Palette.stop
        }
    }

    private var ink: Color {
        guard isEnabled else { return role == .indoor || role == .compact ? Palette.faint : Palette.onNightFaint }
        switch role {
        case .indoor, .compact: return Palette.onAccent
        case .onNight, .field, .stop: return Palette.nightInk
        case .delete: return .white
        }
    }

    private var height: CGFloat {
        switch role {
        case .compact: return Touch.small
        case .field, .stop: return Touch.field
        case .indoor, .onNight, .delete: return Touch.button
        }
    }

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(role == .compact ? .subheadline.weight(.semibold) : role == .field || role == .stop ? .title2.bold() : .headline)
            .multilineTextAlignment(.center)
            .foregroundStyle(ink)
            .padding(.vertical, Space.xs)
            .padding(.horizontal, 20)
            .frame(maxWidth: role == .compact ? nil : .infinity, minHeight: height)
            .background(fill, in: RoundedRectangle(cornerRadius: height / 2, style: .continuous))
            .contentShape(Rectangle())
            .opacity(configuration.isPressed ? 0.75 : 1)
    }
}

/// A darker grey than the page, without an edge.
struct SecondaryButtonStyle: ButtonStyle {
    var tint: Color = Palette.ink
    var minHeight = Touch.button
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .multilineTextAlignment(.center)
            .foregroundStyle(isEnabled ? tint : Palette.faint)
            .padding(.vertical, Space.xs)
            .padding(.horizontal, 20)
            .frame(maxWidth: .infinity, minHeight: minHeight)
            .background(isEnabled ? Palette.tile : Palette.sunken, in: RoundedRectangle(cornerRadius: minHeight / 2, style: .continuous))
            .contentShape(Rectangle())
            .opacity(configuration.isPressed ? 0.7 : 1)
    }
}

/// The red dot in front of every button that starts recording, the red square in front of the one that ends it.
@MainActor
private struct RecordMark: View {
    var isStop = false
    @ScaledMetric(relativeTo: .headline) private var side: CGFloat = 16

    var body: some View {
        RoundedRectangle(cornerRadius: isStop ? side * 0.28 : side / 2, style: .continuous)
            .fill(Palette.recording).frame(width: side, height: side).accessibilityHidden(true)
    }
}

/// The words of a button that starts or ends recording.
@MainActor
struct RecordLabel: View {
    let text: String
    var isStop = false

    init(_ text: String, isStop: Bool = false) { (self.text, self.isStop) = (text, isStop) }

    var body: some View {
        HStack(spacing: Space.s) {
            RecordMark(isStop: isStop)
            Text(text)
        }
    }
}

/// The words of a button, or a wheel while it works.
@MainActor
struct BusyLabel: View {
    let text: String
    let isBusy: Bool

    init(_ text: String, isBusy: Bool) { (self.text, self.isBusy) = (text, isBusy) }

    var body: some View { if isBusy { ProgressView().accessibilityLabel("Đang làm") } else { Text(text) } }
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
    /// Next to a sentence, only as wide as its word.
    static var compact: PrimaryButtonStyle { PrimaryButtonStyle(role: .compact) }
    /// White, for the dark top of a page.
    static var onNight: PrimaryButtonStyle { PrimaryButtonStyle(role: .onNight) }
    static var delete: PrimaryButtonStyle { PrimaryButtonStyle(role: .delete) }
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
