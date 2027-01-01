import SwiftUI
import TennisCore

/// How fast the wrist turned: the chosen kind as a picture, the others in a line each.
@MainActor
struct SwingPart: View {
    let speeds: SwingSpeeds
    let onOpen: (StrokeKind) -> Void

    var body: some View {
        PagePart("Vung nhanh cỡ nào", remark: speeds.shown == nil ? needed : nil) {
            if let shown = speeds.shown {
                if let histogram = Histogram(shown.values, quartiles: shown.spread.q1...shown.spread.q3) {
                    HistogramChart(histogram: histogram) { Format.number($0) }
                }
                Text("Phần đậm là một nửa số cú \(shown.kind.title.lowercased()): \(range(shown)).").smallPrint()
            }
            if !speeds.others.isEmpty {
                CardFrame {
                    ForEach(speeds.others) { row in Button { onOpen(row.kind) } label: { OpenRow { ValueRow(row.kind.title, range(row)).font(.subheadline) } }.buttonStyle(.row) }
                }
            }
        } trailing: {
            if speeds.shown != nil { MoreText(Self.reading, title: "Cách đọc") }
        }
    }

    private func range(_ row: SwingSpeeds.Row) -> String { "\(Format.number(row.spread.q1)) đến \(Format.swing(row.spread.q3))" }

    private var needed: String {
        let start = "Cần \(TennisConfig.swingMinStrokes) cú cùng loại."
        return speeds.most.map { start + " Nhiều nhất: \($0.kind.title.lowercased()), \($0.count) cú." } ?? start
    }

    private static let reading = [
        "Mỗi cột đếm số cú có tốc độ gần nhau. Phần đậm là một nửa số cú nằm giữa: một phần tư chậm hơn, một phần tư nhanh hơn.",
        "Watch đo cổ tay xoay nhanh tới đâu, tính bằng độ mỗi giây. Đây không phải tốc độ bóng, và không nói cú đó hay hay dở.",
        "Loại cú nào chưa đủ \(TennisConfig.swingMinStrokes) cú thì chưa hiện.",
    ]
}
