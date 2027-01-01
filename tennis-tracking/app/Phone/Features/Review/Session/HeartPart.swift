import SwiftUI

/// The heart rate of the whole session, with a cross where a stroke was missed. It says what was measured, not why.
@MainActor
struct HeartPart: View {
    let line: HeartLine
    /// Whose misses are marked, as in "cú thuận tay".
    let strokes: String

    var body: some View {
        PagePart("Nhịp tim", remark: "Cao nhất \(line.highest), trung bình \(line.average) nhịp mỗi phút.") {
            VStack(spacing: Space.xs) {
                HStack(spacing: Space.s) {
                    Canvas { context, size in draw(&context, size) }
                    levels
                }
                .frame(height: 104)
                HStack {
                    Text("phút 0")
                    Spacer()
                    Text(Format.number(line.minutes))
                    Color.clear.frame(width: Self.labelWidth, height: 1)
                }
                .font(.caption.weight(.medium).monospacedDigit()).foregroundStyle(Palette.faint)
            }
            .dynamicTypeSize(...DynamicTypeSize.xxLarge)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(spoken)
            if !line.misses.isEmpty {
                HStack(spacing: 6) {
                    Image(systemName: "xmark").font(.caption.weight(.bold)).foregroundStyle(Palette.coral).accessibilityHidden(true)
                    Text("\(strokes) hỏng" + (line.missesLeftOut > 0 ? ", \(line.missesLeftOut) cú không có nhịp tim lúc đánh" : ""))
                }
                .font(.subheadline.weight(.medium)).foregroundStyle(Palette.faint)
            }
        }
    }

    private static let labelWidth: CGFloat = 34

    /// The two ends of what was measured, beside the line.
    private var levels: some View {
        GeometryReader { proxy in
            let room = proxy.size.height
            ForEach([line.highest, line.lowest], id: \.self) { bpm in
                Text("\(bpm)").font(.caption.weight(.medium)).monospacedDigit().foregroundStyle(Palette.faint).fixedSize()
                    .frame(width: proxy.size.width, height: 16, alignment: .trailing)
                    .offset(y: min(room - 16, max(0, y(Double(bpm), room) - 8)))
            }
        }
        .frame(width: Self.labelWidth)
    }

    /// Half a cross stays free above and below.
    private func y(_ bpm: Double, _ height: CGFloat) -> CGFloat {
        let room: CGFloat = height - 12
        return 6 + room * CGFloat(1 - line.height(of: bpm))
    }

    private func draw(_ context: inout GraphicsContext, _ size: CGSize) {
        func place(_ point: HeartLine.Point) -> CGPoint {
            let x: CGFloat = 5 + (size.width - 10) * CGFloat(point.along)
            return CGPoint(x: x, y: y(point.bpm, size.height))
        }
        for piece in line.pieces {
            context.stroke(Path { $0.addLines(piece.map(place)) }, with: .color(Palette.jade), style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round))
        }
        for miss in line.misses.map(place) {
            let cross = Path { path in
                for side: CGFloat in [-1, 1] {
                    path.move(to: CGPoint(x: miss.x - 4, y: miss.y - 4 * side))
                    path.addLine(to: CGPoint(x: miss.x + 4, y: miss.y + 4 * side))
                }
            }
            context.stroke(cross, with: .color(Palette.background), style: StrokeStyle(lineWidth: 5, lineCap: .round))
            context.stroke(cross, with: .color(Palette.coral), style: StrokeStyle(lineWidth: 2, lineCap: .round))
        }
    }

    private var spoken: String {
        "Đường nhịp tim trong \(Format.spokenDuration(line.minutes * 60)), từ \(line.lowest) đến \(line.highest) nhịp mỗi phút"
            + (line.misses.isEmpty ? "" : ", \(line.misses.count) \(strokes) hỏng được đánh dấu")
    }
}
