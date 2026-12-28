import SwiftUI

/// The camera screens: the picture with its controls on one side, the panel on the other; one above the other when the phone stands upright.
@MainActor
struct FieldLayout<Main: View, Panel: View>: View {
    @ViewBuilder let main: Main
    @ViewBuilder let panel: Panel

    var body: some View {
        GeometryReader { proxy in
            let isWide = proxy.size.width > proxy.size.height
            // One layout that changes its axis keeps the camera's view alive while the phone turns.
            let layout = isWide ? AnyLayout(HStackLayout(spacing: Space.l)) : AnyLayout(VStackLayout(spacing: Space.m))
            layout {
                VStack(spacing: Space.s) { main }
                    .frame(maxWidth: .infinity, maxHeight: isWide ? .infinity : nil, alignment: .top)
                    .layoutPriority(1)
                    // A phone on its side is too low for the largest text next to a picture. The panel scrolls and keeps it.
                    .dynamicTypeSize(...(isWide ? DynamicTypeSize.xxxLarge : .accessibility5))
                VStack(spacing: Space.s) { panel }
                    .frame(width: isWide ? min(320, proxy.size.width * 0.4) : nil)
                    .frame(maxWidth: isWide ? nil : .infinity, maxHeight: .infinity)
            }
            .padding(isWide ? Space.m : Space.l)
        }
    }
}

extension View {
    /// Outdoors: black in both appearances of the phone.
    func fieldScreen(_ background: Color = .black) -> some View {
        foregroundStyle(Palette.ink)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(background.ignoresSafeArea())
            .environment(\.colorScheme, .dark)
    }

    /// A coloured rim around the whole display.
    func edgeFrame(_ color: Color?) -> some View {
        overlay {
            if let color {
                EdgeFrame().fill(color, style: FillStyle(eoFill: true)).ignoresSafeArea().allowsHitTesting(false).accessibilityHidden(true)
            }
        }
        .environment(\.colorScheme, .dark)
    }
}

/// Round inside and square outside, so that the corners of the display are filled too.
private struct EdgeFrame: Shape {
    private let width: CGFloat = 8

    func path(in rect: CGRect) -> Path {
        var path = Path(rect)
        path.addPath(Path(roundedRect: rect.insetBy(dx: width, dy: width), cornerRadius: 44, style: .continuous))
        return path
    }
}

/// Two or three choices side by side, each as tall as a finger.
@MainActor
struct FieldChoice<Value: Hashable>: View {
    struct Option: Identifiable {
        let value: Value
        let title: String
        var detail: String?
        var id: Value { value }
    }

    let title: String
    let options: [Option]
    let selection: Value
    let onPick: (Value) -> Void

    var body: some View {
        HStack(spacing: 2) {
            ForEach(options) { option in
                let isOn = option.value == selection
                Button { onPick(option.value) } label: {
                    VStack(spacing: 0) {
                        Text(option.title).font(.subheadline.weight(.semibold))
                        if let detail = option.detail { Text(detail).font(.caption) }
                    }
                    .lineLimit(1)
                    .foregroundStyle(isOn ? Palette.background : Palette.ink)
                    .padding(.horizontal, Space.m)
                    .frame(minWidth: Touch.small, minHeight: Touch.small)
                    .background(isOn ? Palette.ink : .clear, in: RoundedRectangle(cornerRadius: Radius.button - 2, style: .continuous))
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(isOn ? .isSelected : [])
            }
        }
        .padding(2)
        .background(Palette.sunken, in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(title)
    }
}
