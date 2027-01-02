import SwiftUI
import TennisCore

/// What became of the strokes of the chosen kind, how many there are of each kind, and the ways into them.
@MainActor
struct SessionResultsPart: View {
    let items: [StrokeItem]
    let map: CourtMap
    let choice: CourtChoice
    /// Drill and length.
    let facts: String?
    let isFirst: Bool
    let hasVideo: Bool
    /// The clocks were matched, but nothing confirmed it.
    let isUnverified: Bool
    var isReadOnly = false
    let otherActions: [SessionAction]
    let onOpen: (SessionRoute) -> Void
    let onAction: (SessionAction) -> Void

    var body: some View {
        PagePart(isFirst: isFirst) {
            OutcomeSummary(tally: OutcomeTally(choice.ofKind(items)), kind: choice.kind) { result in
                onOpen(.strokes(title: result.title, StrokeFilter(kinds: choice.kind.map { [$0] } ?? [], results: [result])))
            }
            if !map.spots.isEmpty { note("Trên sân, dấu × là cú hỏng, chấm trắng nhỏ là cú chưa rõ kết quả. Chạm vào một cú để xem.") }
            if hasVideo, !map.withoutPlace.isEmpty { withoutPlace }
            if isUnverified {
                Label("Buổi này chưa kiểm được giờ giữa Watch và video.", systemImage: Severity.warning.symbol).font(.footnote).foregroundStyle(Palette.warning)
            }
            Hairline()
            KindCounts(items: items) { onOpen(.strokes(of: $0)) }
            SideBySide { if let facts { note(facts) } } trailing: { MoreText(isReadOnly ? CopyWords.kindNotes : Self.kindNotes, title: "Cách gọi loại cú") }
            CardFrame {
                Button { onOpen(.strokes(title: "Các cú", StrokeFilter())) } label: { RowLabel("Tất cả các cú", symbol: "list.bullet", value: "\(items.count)") }
                    .buttonStyle(.row)
                ForEach(otherActions, id: \.self) { action in
                    Button { onAction(action) } label: { RowLabel(action.title, symbol: action.symbol, tint: Palette.signCoral) }.buttonStyle(.row)
                }
            }
        }
    }

    private var withoutPlace: some View {
        let text = items.allSatisfy { $0.place == nil } ? "Chưa có chỗ đứng nào. Cần đánh dấu vạch sân và phân tích xong video."
            : "\(map.withoutPlace.count) cú không thấy chỗ đứng nên không có trên sân."
        return Button { onOpen(.strokes(title: "Không có vị trí", StrokeFilter(ids: Set(map.withoutPlace.map(\.id))))) } label: {
            note(text).multilineTextAlignment(.leading).frame(maxWidth: .infinity, minHeight: Touch.small, alignment: .leading).contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .tightTouch()
    }

    private static let kindNotes = [
        StrokeKind.note, "“Chưa rõ” là cú app chưa đủ chắc. Mở ra và chọn loại giúp app.",
        "Thuận tay và trái tay bị đổi chỗ cho nhau? Mở nút ba chấm ở góc trên, chọn Tay cầm vợt, tay đeo Watch.",
    ]

    private func note(_ text: String) -> some View { Text(text).smallPrint() }
}
