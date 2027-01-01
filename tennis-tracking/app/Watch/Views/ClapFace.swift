import SwiftUI

/// Right after Start: three claps near the iPhone, so that its clock can be matched later. A dot lights up for each one the Watch felt.
struct ClapFace: View {
    let felt: Int
    let skip: () -> Void

    var body: some View {
        Dial(mood: .ready, ring: .empty) {
            Image(systemName: "iphone").font(.title3).foregroundStyle(Palette.faint).accessibilityLabel("Đứng gần iPhone")
            dots
            Text("Vỗ tay ba cái").font(.title3.bold()).foregroundStyle(Palette.ink).accessibilityHint("Hai cái liền, đợi, cái nữa")
            Button(action: skip) {
                Text("Bỏ qua")
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(Palette.accent)
                    .padding(.vertical, Space.xs)
                    .contentShape(Rectangle().inset(by: -Space.m))
            }
            .buttonStyle(.plain)
        }
    }

    /// As far apart as the claps are in time: this is what says how to clap.
    private var dots: some View {
        HStack(spacing: Space.xs) {
            dot(1)
            dot(2)
            dot(3).padding(.leading, Space.xl)
        }
        .padding(.vertical, Space.xs)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Watch cảm thấy \(felt) trên 3 cái vỗ")
    }

    private func dot(_ number: Int) -> some View {
        let isLit = number <= felt
        let side = 22 * ScreenLayout.scale
        return Circle()
            .fill(isLit ? Palette.accent : .clear)
            .frame(width: side, height: side)
            .overlay {
                if !isLit { Circle().strokeBorder(Palette.accent, style: StrokeStyle(lineWidth: 2.2, lineCap: .round, dash: [1, 5])) }
            }
            .padding(Space.xs)
            .overlay { Circle().strokeBorder(Palette.accent.opacity(isLit ? 0.3 : 0), lineWidth: 2) }
    }
}
