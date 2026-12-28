import SwiftUI
import TennisCore

/// Under the court: which kind of stroke, and all of them, the ones in or the missed ones.
@MainActor
struct CourtFilterBar: View {
    @Binding var choice: CourtChoice
    let kinds: [StrokeKind]
    /// Without any result there is nothing to tell apart.
    let hasResults: Bool
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: Space.s)) : AnyLayout(HStackLayout(spacing: Space.s))
        layout {
            kindMenu
            if hasResults { results }
        }
        .font(.subheadline.weight(.semibold))
        .foregroundStyle(Palette.onNight)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, Space.page)
    }

    private var kindMenu: some View {
        Menu {
            Picker("Loại cú trên sân", selection: $choice.kind) {
                Text("Mọi loại").tag(StrokeKind?.none)
                ForEach(kinds, id: \.self) { Label($0.title, systemImage: $0.symbol).tag(StrokeKind?.some($0)) }
            }
        } label: {
            HStack(spacing: Space.xs) {
                Text(name)
                Image(systemName: "chevron.down").font(.caption.weight(.bold)).accessibilityHidden(true)
            }
            .lineLimit(1)
            .padding(.horizontal, Space.l)
            .frame(minHeight: Touch.small)
            .background(Palette.nightGlass, in: Capsule())
            .contentShape(Capsule())
        }
        .fixedSize()
        .accessibilityLabel("Loại cú trên sân: \(name)")
    }

    private var name: String { choice.kind?.shortTitle ?? "Mọi loại" }

    private var results: some View {
        HStack(spacing: 0) {
            ForEach(CourtChoice.Result.allCases, id: \.self) { result in
                let isOn = result == choice.result
                Button { choice.result = result } label: {
                    Text(result.title).lineLimit(1).minimumScaleFactor(0.6)
                        .foregroundStyle(isOn ? Palette.nightInk : Palette.onNight)
                        .padding(.horizontal, Space.xs)
                        .frame(maxWidth: .infinity, minHeight: Touch.small - 8)
                        .background(isOn ? Color.white : .clear, in: Capsule())
                        .padding(.vertical, Space.xs)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(isOn ? .isSelected : [])
            }
        }
        .padding(.horizontal, Space.xs)
        .background(Palette.nightGlass, in: Capsule())
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Kết quả trên sân")
    }
}
