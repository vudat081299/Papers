import SwiftUI
import TennisCore

/// The end of a walk in which only misses were tapped: the app records nothing by itself, the player says what became of the others.
@MainActor
struct UntappedPage: View {
    let strokes: [StrokeItem]
    /// The last tap; `nil` when there is nothing to take back.
    var undo: String?
    let onUndo: () -> Void
    let onLanded: () -> Void
    /// These, once more, with a tap for each.
    let onJudge: ([StrokeItem]) -> Void

    var body: some View {
        HeroPage {
            HeroTitle("Bạn đã xem hết", "\(strokes.count) cú không bấm gì").padding(.horizontal, Space.page).padding(.vertical, Space.l)
        } content: {
            PagePart("Các cú ấy đều vào?", remark: "App chưa ghi gì cho chúng. Đóng lại thì chúng vẫn là chưa chấm.", isFirst: true) {
                Button("Ghi \(strokes.count) cú là vào", action: onLanded).buttonStyle(.primary)
                Button("Chấm lại từng cú") { onJudge(strokes) }.buttonStyle(.secondary)
                if undo != nil { WalkUndo(text: undo, onUndo: onUndo) }
            }
            PagePart("\(strokes.count) cú sẽ ghi là vào", remark: "Ngờ cú nào thì chạm để xem và chấm lại cú ấy.") {
                CardFrame {
                    LazyVStack(spacing: 0) {
                        ForEach(strokes) { stroke in
                            Button { onJudge([stroke]) } label: { RowLabel(stroke.kind.title, symbol: "play.fill", value: Format.clock(stroke.minute * 60)) }
                                .buttonStyle(.row)
                        }
                    }
                }
            }
        }
        .tint(Palette.accent)
    }
}
