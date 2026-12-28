import SwiftUI
import TennisCore

/// How many strokes, of which kinds. The first thing to read after a session.
@MainActor
struct StrokeCountCard: View {
    let model: ReviewModel

    var body: some View {
        let tally = SessionSummary.counts(model.rows)
        CardFrame(model.bundle?.info.drill) {
            StatPart(SessionStats.all(strokes: model.items.count, results: OutcomeTally(model.items), seconds: model.bundle?.videoDuration ?? 0))
            if !tally.isEmpty { CardPart { kinds(tally) } }
        }
    }

    @ViewBuilder private func kinds(_ tally: [StrokeKind: Int]) -> some View {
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
        MoreText(notes(tally), title: "Cách gọi loại cú")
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
