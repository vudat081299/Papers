import SwiftUI
import TennisCore

/// How many strokes, of which kinds. The first thing to read after a session.
@MainActor
struct StrokeCountCard: View {
    let model: ReviewModel

    var body: some View {
        let tally = SessionSummary.counts(model.rows)
        Card {
            SideBySide(alignment: .lastTextBaseline) {
                BigNumber(value: "\(model.items.count)", unit: "cú")
            } trailing: {
                Text(facts).font(.subheadline).foregroundStyle(Palette.faint).multilineTextAlignment(.trailing)
            }
            if !tally.isEmpty {
                SplitBar.kinds(tally)
                CountGrid {
                    ForEach(SessionSummary.kinds(model.rows), id: \.self) { kind in
                        NavigationLink {
                            StrokeListView(title: kind.title, model: model, filter: StrokeFilter(kinds: [kind]))
                        } label: {
                            CountCell(title: kind.shortTitle, count: tally[kind] ?? 0) { KindMark(kind) }
                        }
                        .buttonStyle(.plain)
                    }
                }
                MoreText(notes(tally), title: "Cách gọi loại cú").padding(.vertical, -Space.s)
            }
        }
    }

    private var facts: String {
        let seconds = model.bundle?.videoDuration ?? 0
        return [model.bundle?.info.drill, seconds > 0 ? Format.spokenDuration(seconds) : nil].compactMap { $0 }.joined(separator: "\n")
    }

    private func notes(_ tally: [StrokeKind: Int]) -> [String] {
        [StrokeKind.note,
         tally[.unknown] == nil ? "" : "“Chưa rõ” là cú app chưa đủ chắc. Mở ra và chọn loại giúp app.",
         "Thuận tay và trái tay bị đổi chỗ cho nhau? Mở nút ba chấm ở góc trên, chọn Tay cầm vợt, tay đeo Watch."]
    }
}

extension SessionSummary {
    /// Kinds that occur, always in the same order.
    static func kinds(_ rows: [ShotRow]) -> [StrokeKind] {
        let tally = counts(rows)
        return (StrokeKind.playable + [.unknown]).filter { tally[$0] != nil }
    }
}
