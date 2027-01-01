import SwiftUI

/// Which recording of the Watch belongs to this film.
@MainActor
struct MergeView: View {
    let partners: [SessionCard]
    let onPick: (SessionCard) -> Void
    @State private var chosen: SessionCard?

    var body: some View {
        SheetPage("Chọn bản ghi Watch", exit: .cancel) {
            CardFrame {
                ForEach(partners) { card in
                    Button { chosen = card } label: {
                        RowLabel("Bắt đầu lúc \(Format.time(card.date))", symbol: "applewatch", tint: Palette.signGrey, value: card.strokeCount.map { "\($0) cú" } ?? "Chưa phân tích")
                    }
                    .buttonStyle(.row)
                }
            }
        }
        .confirmationDialog("Ghép hai bản ghi?", isPresented: Binding(get: { chosen != nil }, set: { if !$0 { chosen = nil } }), titleVisibility: .visible) {
            Button("Ghép") { if let chosen { onPick(chosen) } }
        } message: {
            Text("Chỉ ghép khi cả hai cùng một buổi. Ghép rồi thì không tách lại được.")
        }
    }
}
