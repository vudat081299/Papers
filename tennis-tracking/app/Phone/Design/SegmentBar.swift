import SwiftUI

enum SegmentLook {
    case page
    /// Outdoors: the chosen one is bright, and long words stand one below the other.
    case field
    /// On the dark top of a page.
    case night
}

/// Two to four short answers side by side, one of them chosen.
@MainActor
struct SegmentBar<Value: Hashable>: View {
    struct Option: Identifiable {
        let id: Value
        let name: String
        var detail: String?
    }

    let title: String
    let options: [Option]
    let selection: Value
    var look = SegmentLook.page
    let onPick: (Value) -> Void

    var body: some View {
        Group {
            if look == .field {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 2) { buttons }
                    VStack(spacing: 2) { buttons }
                }
            } else {
                HStack(spacing: 2) { buttons }
            }
        }
        .padding(2)
        .background(look == .night ? Palette.nightGlass : Palette.sunken, in: shape(Radius.button))
        .accessibilityElement(children: .contain)
        .accessibilityLabel(title)
    }

    private var buttons: some View {
        ForEach(options) { option in
            let isOn = option.id == selection
            Button { onPick(option.id) } label: {
                VStack(spacing: 0) {
                    // Outdoors the words break instead of getting small.
                    Text(option.name).font(.subheadline.weight(.semibold)).lineLimit(look == .field ? nil : 1).minimumScaleFactor(look == .field ? 1 : 0.6)
                    if let detail = option.detail { Text(detail).font(.caption) }
                }
                .multilineTextAlignment(.center)
                .foregroundStyle(ink(isOn))
                .padding(.horizontal, Space.s)
                .frame(minWidth: Touch.small, maxWidth: .infinity, minHeight: Touch.small)
                .background(isOn ? fill : .clear, in: shape(Radius.button - 2))
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityAddTraits(isOn ? .isSelected : [])
        }
    }

    private func shape(_ radius: CGFloat) -> RoundedRectangle { RoundedRectangle(cornerRadius: radius, style: .continuous) }

    private var fill: Color {
        switch look {
        case .page: return Palette.surface
        case .field: return Palette.accent
        case .night: return .white
        }
    }

    private func ink(_ isOn: Bool) -> Color {
        switch look {
        case .page: return isOn ? Palette.ink : Palette.faint
        case .field: return isOn ? Palette.onAccent : Palette.ink
        case .night: return isOn ? Palette.nightInk : Palette.onNight
        }
    }
}
