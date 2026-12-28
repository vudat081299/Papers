import SwiftUI

/// Which recording of the Watch belongs to this film.
@MainActor
struct MergeView: View {
    let partners: [SessionCard]
    let onPick: (SessionCard) -> Void
    @State private var chosen: SessionCard?
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: Space.m) {
                    ForEach(partners) { card in
                        Button { chosen = card } label: { row(card) }.buttonStyle(.plain)
                    }
                }
                .padding(Space.l)
            }
            .screenBackground()
            .navigationTitle("Chọn bản ghi Watch")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Huỷ") { dismiss() } } }
            .confirmationDialog("Ghép hai bản ghi?", isPresented: Binding(get: { chosen != nil }, set: { if !$0 { chosen = nil } }), titleVisibility: .visible) {
                Button("Ghép") { if let chosen { onPick(chosen) } }
            } message: {
                Text("Chỉ ghép khi cả hai cùng một buổi. Ghép rồi thì không tách lại được.")
            }
        }
        .presentationDetents([.medium, .large])
    }

    private func row(_ card: SessionCard) -> some View {
        Card {
            HStack(spacing: Space.m) {
                Image(systemName: "applewatch").font(.title2).foregroundStyle(Palette.accent).accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 2) {
                    Text("Bắt đầu lúc \(Format.time(card.date))").font(.headline)
                    Text(card.strokeCount.map { "\($0) cú" } ?? "Chưa phân tích").font(.subheadline).foregroundStyle(Palette.faint)
                }
                Spacer(minLength: 0)
                Image(systemName: "chevron.right").font(.caption.weight(.bold)).foregroundStyle(Palette.faint).accessibilityHidden(true)
            }
        }
        .accessibilityElement(children: .combine)
    }
}
