import SwiftUI
import TennisCore

/// The differences that come up when chance decides which block belongs to which way, and where the difference of the player stands among them.
@MainActor
struct ChanceChart: View {
    let chance: TrialAnswer.Chance

    var body: some View {
        VStack(spacing: Space.xs) {
            GeometryReader { proxy in
                Text("của bạn").font(.caption.weight(.semibold)).fixedSize()
                    .position(x: min(proxy.size.width - 28, max(28, place(chance.difference, proxy.size.width))), y: 8)
            }
            .frame(height: 16)
            Canvas { context, size in draw(&context, size) }.frame(height: 58)
            Text("chênh lệch nếu hai cách như nhau").font(.caption.weight(.medium)).foregroundStyle(Palette.faint)
        }
        .dynamicTypeSize(...DynamicTypeSize.xxLarge)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Biểu đồ chênh lệch khi xáo ngẫu nhiên. \(chance.title). \(chance.remark)")
    }

    private var shuffles: TrialChance { chance.shuffles }

    /// As far on both sides of no difference, with half a column of room.
    private var reach: Double {
        let last = shuffles.difference(shuffles.counts.count - 1)
        return max(abs(shuffles.first), abs(last)) + shuffles.width
    }

    private func place(_ difference: Double, _ width: CGFloat) -> CGFloat {
        width * CGFloat((difference + reach) / (2 * reach))
    }

    private func draw(_ context: inout GraphicsContext, _ size: CGSize) {
        let most = CGFloat(max(1, shuffles.counts.max() ?? 1))
        let step: CGFloat = size.width * CGFloat(shuffles.width / (2 * reach))
        let column: CGFloat = min(14, step * 0.8)
        let ground: CGFloat = size.height - 1
        for (index, count) in shuffles.counts.enumerated() where count > 0 {
            let tall: CGFloat = max(0.6, (ground - 8) * CGFloat(count) / most)
            let box = CGRect(x: place(shuffles.difference(index), size.width) - column / 2, y: ground - tall, width: column, height: tall)
            context.fill(Path(roundedRect: box, cornerRadius: min(1.5, column / 2)), with: .color(Palette.muted))
        }
        context.fill(Path(CGRect(x: 0, y: ground, width: size.width, height: 1)), with: .color(Palette.muted))
        let x = place(chance.difference, size.width)
        context.fill(Path(CGRect(x: x - 1.25, y: 6, width: 2.5, height: ground - 6)), with: .color(Palette.accent))
        context.fill(Path(ellipseIn: CGRect(x: x - 6, y: 0, width: 12, height: 12)), with: .color(Palette.accent))
    }
}
