import SwiftUI
import TennisCore

@MainActor
struct MergeView: View {
    let partners: [SessionCard]
    let onPick: (SessionCard) -> Void
    @State private var chosen: SessionCard?
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            List(partners) { card in
                Button { chosen = card } label: {
                    VStack(alignment: .leading) {
                        Text("Watch bắt đầu lúc \(Format.time(card.date))").foregroundStyle(Color.primary)
                        Text(card.strokeCount.map { "\($0) cú" } ?? "Chưa phân tích").font(.footnote).foregroundStyle(Color.secondary)
                    }
                    .frame(minHeight: Theme.minTouch)
                }
            }
            .navigationTitle("Chọn bản ghi Watch")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .cancellationAction) { Button("Huỷ") { dismiss() } } }
            .confirmationDialog("Ghép hai bản ghi?", isPresented: Binding(get: { chosen != nil }, set: { if !$0 { chosen = nil } }), titleVisibility: .visible) {
                Button("Ghép") { if let chosen { onPick(chosen) } }
            } message: {
                Text("Chỉ ghép khi cả hai cùng một buổi. Ghép rồi thì không tách lại được.")
            }
        }
    }
}
