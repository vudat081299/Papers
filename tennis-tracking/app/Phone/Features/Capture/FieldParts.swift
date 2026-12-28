import SwiftUI

/// A few words over the picture.
@MainActor
struct FieldPill<Mark: View>: View {
    let text: String
    @ViewBuilder let mark: Mark

    var body: some View {
        HStack(spacing: Space.s) {
            mark
            Text(text).fixedSize(horizontal: false, vertical: true)
        }
        .font(.subheadline.weight(.semibold).monospacedDigit())
        .foregroundStyle(.white)
        .padding(.horizontal, 15)
        .padding(.vertical, Space.s)
        .background(Palette.scrim.opacity(0.66), in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
        .accessibilityElement(children: .combine)
    }
}

extension FieldPill where Mark == EmptyView {
    init(_ text: String) { self.init(text: text) { EmptyView() } }
}

/// What the player should do now, brighter than everything else over the picture.
@MainActor
struct FieldPrompt: View {
    let text: String

    init(_ text: String) { self.text = text }

    var body: some View {
        Text(text)
            .font(.headline)
            .foregroundStyle(Palette.nightInk)
            .fixedSize(horizontal: false, vertical: true)
            .padding(.horizontal, Space.page)
            .padding(.vertical, Space.s)
            .frame(minHeight: 48)
            .background(.white, in: RoundedRectangle(cornerRadius: Radius.tile, style: .continuous))
    }
}

/// The buttons next to the white one: dark on the picture, on black and on the red of an alarm.
struct FieldGlassStyle: ButtonStyle {
    @Environment(\.isEnabled) private var isEnabled

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .multilineTextAlignment(.center)
            .foregroundStyle(isEnabled ? Palette.onNight : Palette.onNightFaint)
            .padding(.horizontal, Space.page)
            .frame(maxWidth: .infinity, minHeight: Touch.field)
            .background { Capsule().fill(Palette.scrim.opacity(0.66)).overlay { Capsule().fill(Palette.nightGlass) } }
            .contentShape(Capsule())
            .opacity(configuration.isPressed ? 0.7 : 1)
    }
}

extension ButtonStyle where Self == FieldGlassStyle {
    static var fieldGlass: FieldGlassStyle { FieldGlassStyle() }
}
