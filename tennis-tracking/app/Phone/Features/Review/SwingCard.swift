import SwiftUI
import TennisCore

/// How fast the wrist turned, for each kind with enough strokes.
@MainActor
struct SwingCard: View {
    let model: ReviewModel

    var body: some View {
        let scale = SwingScale(model.rows)
        Card("Tốc độ xoay cổ tay") {
            if scale.rows.isEmpty {
                Text(needed(scale)).font(.subheadline).foregroundStyle(Palette.faint)
            } else {
                VStack(spacing: Space.m) {
                    ForEach(scale.rows) { row in link(row, scale) }
                    ends(scale)
                }
                if scale.isPartial {
                    Text("Loại khác chưa đủ \(TennisConfig.swingMinStrokes) cú.").font(.footnote).foregroundStyle(Palette.faint)
                }
                Text("Không phải tốc độ bóng, và không nói cú đó hay hay dở.").font(.footnote).foregroundStyle(Palette.faint)
            }
        } trailing: {
            if !scale.rows.isEmpty { MoreText(Self.reading, title: "Cách đọc") }
        }
    }

    private static let reading = [
        "Vạch đậm là cú ở giữa: một nửa số cú nhanh hơn, một nửa chậm hơn.",
        "Dải nhạt là khoảng của một nửa số cú nằm gần giữa nhất. Dải ngắn nghĩa là các cú đều tay.",
        "Watch đo cổ tay xoay nhanh tới đâu, tính bằng độ mỗi giây. Đây không phải tốc độ bóng.",
    ]

    private func needed(_ scale: SwingScale) -> String {
        let start = "Cần \(TennisConfig.swingMinStrokes) cú cùng loại."
        guard let most = scale.most else { return start }
        return start + " Nhiều nhất: \(most.kind.title.lowercased()), \(most.count) cú."
    }

    private func link(_ row: SwingScale.Row, _ scale: SwingScale) -> some View {
        NavigationLink {
            StrokeListView(title: row.kind.title, model: model, filter: StrokeFilter(kinds: [row.kind]))
        } label: {
            SwingRow(row: row, scale: scale)
        }
        .buttonStyle(.plain)
    }

    private func ends(_ scale: SwingScale) -> some View {
        HStack {
            Text(Format.number(scale.low))
            Spacer()
            Text(Format.swing(scale.high))
        }
        .font(.caption.monospacedDigit())
        .foregroundStyle(Palette.faint)
        .accessibilityHidden(true)
    }
}

@MainActor
private struct SwingRow: View {
    let row: SwingScale.Row
    let scale: SwingScale

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            SideBySide {
                HStack(spacing: Space.s) {
                    KindMark(row.kind)
                    Text(row.kind.title).font(.subheadline)
                    Text("\(row.spread.n) cú").font(.subheadline).foregroundStyle(Palette.faint)
                }
            } trailing: {
                Text(Format.swing(row.spread.median)).font(.headline.monospacedDigit())
            }
            bar
            Text("Một nửa số cú: \(Format.number(row.spread.q1)) đến \(Format.number(row.spread.q3))")
                .font(.caption.monospacedDigit()).foregroundStyle(Palette.faint)
        }
        .frame(minHeight: Touch.small)
        .contentShape(Rectangle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(spoken)
    }

    private var bar: some View {
        GeometryReader { proxy in
            let width: CGFloat = proxy.size.width
            let start: CGFloat = width * scale.position(row.spread.q1)
            let end: CGFloat = width * scale.position(row.spread.q3)
            let middle: CGFloat = width * scale.position(row.spread.median)
            ZStack(alignment: .leading) {
                Capsule().fill(Palette.sunken).frame(height: 2)
                RoundedRectangle(cornerRadius: Radius.bar, style: .continuous).fill(row.kind.color.opacity(0.28))
                    .frame(width: max(12, end - start), height: 16).offset(x: start)
                Capsule().fill(row.kind.color).frame(width: 4, height: 16).offset(x: middle - 2)
            }
            .frame(height: proxy.size.height)
        }
        .frame(height: 16)
    }

    private var spoken: String {
        let (low, high) = (Format.number(row.spread.q1), Format.number(row.spread.q3))
        return "\(row.kind.title), \(row.spread.n) cú, ở giữa \(Format.number(row.spread.median)) độ mỗi giây, một nửa số cú từ \(low) đến \(high)"
    }
}
