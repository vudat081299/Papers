import SwiftUI

/// Both ways, one above the other on the same axis: the share of balls in, and every block as a dot over the balls it brought in.
@MainActor
struct BlockDotsChart: View {
    let dots: BlockDots
    /// New way, then old way.
    let arms: [TrialAnswer.Arm]
    let strokesPerBlock: Int
    @Environment(\.dynamicTypeSize) private var typeSize
    @ScaledMetric(relativeTo: .largeTitle) private var nameWidth: CGFloat = 86

    var body: some View {
        VStack(alignment: .leading, spacing: Space.m) {
            row(arms[0], dots.new, Palette.nightJade)
            row(arms[1], dots.old, Palette.onNight)
            HStack(spacing: Space.s) {
                if !isStacked { Color.clear.frame(width: nameWidth, height: 1) }
                axis
            }
            Text(remark).font(.footnote.weight(.medium)).foregroundStyle(Palette.onNightFaint).fixedSize(horizontal: false, vertical: true)
        }
    }

    private var isStacked: Bool { typeSize.isAccessibilitySize }

    private var remark: String {
        let rest = dots.isByShare ? " Lượt có nhiều hay ít cú rõ hơn thì đặt theo tỷ lệ vào." : ""
        return "Mỗi chấm là một lượt \(strokesPerBlock) cú, vào được mấy cú." + rest
    }

    private func row(_ arm: TrialAnswer.Arm, _ counts: [Int: Int], _ color: Color) -> some View {
        let layout = isStacked ? AnyLayout(VStackLayout(alignment: .leading, spacing: Space.xs)) : AnyLayout(HStackLayout(alignment: .bottom, spacing: Space.s))
        return layout {
            VStack(alignment: .leading, spacing: 0) {
                Text(arm.title).font(.subheadline.weight(.medium)).foregroundStyle(Palette.onNight)
                Text(Format.percent(arm.share)).font(.largeTitle.bold().monospacedDigit()).foregroundStyle(color).lineLimit(1).minimumScaleFactor(0.6)
            }
            .frame(width: isStacked ? nil : nameWidth, alignment: .leading)
            .padding(.bottom, Space.xs)
            piles(counts, color)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(arm.title): vào \(Format.percent(arm.share)), \(arm.strokes) cú trong \(arm.blocks) lượt")
    }

    private func piles(_ counts: [Int: Int], _ color: Color) -> some View {
        Canvas { context, size in
            let column: CGFloat = size.width / CGFloat(dots.numbers.count)
            let step: CGFloat = min(16.5, column, (size.height - 4) / CGFloat(dots.most))
            let radius: CGFloat = step * 0.42
            for (number, count) in counts {
                let x: CGFloat = (CGFloat(number - dots.numbers.lowerBound) + 0.5) * column
                for index in 0..<count {
                    let y: CGFloat = size.height - 3 - radius - CGFloat(index) * step
                    context.fill(Path(ellipseIn: CGRect(x: x - radius, y: y - radius, width: radius * 2, height: radius * 2)), with: .color(color))
                }
            }
            context.fill(Path(CGRect(x: 0, y: size.height - 1, width: size.width, height: 1)), with: .color(.white.opacity(0.22)))
        }
        .frame(height: 88)
    }

    private var axis: some View {
        HStack(spacing: 0) {
            ForEach(Array(dots.numbers), id: \.self) { number in
                // Two-digit numbers do not fit under every narrow column.
                Text(dots.numbers.count <= 11 || number.isMultiple(of: 2) ? "\(number)" : "").fixedSize().frame(maxWidth: .infinity)
            }
        }
        .font(.footnote.weight(.medium).monospacedDigit()).foregroundStyle(Palette.onNightFaint)
        .dynamicTypeSize(...DynamicTypeSize.xxLarge)
        .accessibilityHidden(true)
    }
}
