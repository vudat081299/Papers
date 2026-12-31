import SwiftUI

/// Which recording of the Watch belongs to this film.
@MainActor
struct MergeView: View {
    let partners: [SessionCard]
    let onPick: (SessionCard) -> Void
    @State private var chosen: SessionCard?

    var body: some View {
        SheetPage("Chọn bản ghi Watch", exit: .cancel) {
            ForEach(partners) { card in
                Button { chosen = card } label: { row(card) }.buttonStyle(.plain)
            }
        }
        .confirmationDialog("Ghép hai bản ghi?", isPresented: Binding(get: { chosen != nil }, set: { if !$0 { chosen = nil } }), titleVisibility: .visible) {
            Button("Ghép") { if let chosen { onPick(chosen) } }
        } message: {
            Text("Chỉ ghép khi cả hai cùng một buổi. Ghép rồi thì không tách lại được.")
        }
    }

    private func row(_ card: SessionCard) -> some View {
        Card {
            HStack(spacing: Space.m) {
                Image(systemName: "applewatch").font(.title2).foregroundStyle(Palette.accent).accessibilityHidden(true)
                TwoLines("Bắt đầu lúc \(Format.time(card.date))", card.strokeCount.map { "\($0) cú" } ?? "Chưa phân tích")
                Spacer(minLength: 0)
                RowArrow()
            }
        }
        .accessibilityElement(children: .combine)
    }
}
