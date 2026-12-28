import SwiftUI

/// Balls in above the line, misses below it, as the session went on.
@MainActor
struct MinutesPart: View {
    let title: String
    let columns: MinuteColumns

    var body: some View {
        PagePart(title, remark: "Mỗi cột \(columns.minutesPerColumn) phút. Một buổi thôi, chưa nói lên thói quen.") {
            VStack(spacing: Space.xs) {
                Canvas { context, size in draw(&context, size) }.frame(height: 104)
                HStack {
                    Text("phút 0")
                    Spacer()
                    Text("\(columns.lastMinute)")
                }
                .font(.caption.weight(.medium).monospacedDigit()).foregroundStyle(Palette.faint)
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(spoken)
            LegendRow(legend).foregroundStyle(Palette.faint)
        }
    }

    private var legend: [LegendRow.Entry] {
        [.init(Palette.jade, "vào, phía trên"), .init(Palette.coral, "hỏng, phía dưới")] + (columns.hasUnclear ? [.init(Palette.muted, "chưa rõ kết quả")] : [])
    }

    private func draw(_ context: inout GraphicsContext, _ size: CGSize) {
        let tallest = columns.tallest
        let gap: CGFloat = 4
        let unit: CGFloat = (size.height - gap) / CGFloat(max(1, tallest.above + tallest.below))
        let line: CGFloat = unit * CGFloat(tallest.above) + gap / 2
        let step: CGFloat = size.width / CGFloat(columns.columns.count)
        func bar(_ index: Int, from top: CGFloat, count: Int, _ color: Color) {
            guard count > 0 else { return }
            let box = CGRect(x: CGFloat(index) * step + 2, y: top, width: step - 4, height: unit * CGFloat(count))
            context.fill(Path(roundedRect: box, cornerRadius: min(3, box.height / 2)), with: .color(color))
        }
        for (index, column) in columns.columns.enumerated() {
            let made: CGFloat = line - gap / 2 - unit * CGFloat(column.made)
            bar(index, from: made, count: column.made, Palette.jade)
            bar(index, from: made - unit * CGFloat(column.unclear), count: column.unclear, Palette.muted)
            bar(index, from: line + gap / 2, count: column.missed, Palette.coral)
        }
        context.fill(Path(CGRect(x: 0, y: line - 0.5, width: size.width, height: 1)), with: .color(Palette.muted))
    }

    private var spoken: String {
        columns.columns.enumerated().map { index, column in
            "Từ phút \(index * columns.minutesPerColumn): \(column.made) vào, \(column.missed) hỏng"
        }.joined(separator: ". ")
    }
}
