import SwiftUI
import TennisCore

struct SyncView: View {
    @Environment(WatchModel.self) private var model
    @State private var deleting: TransferQueue.Item?

    var body: some View {
        List {
            ForEach([model.problemCaution, model.noticeCaution].compactMap { $0 }) { caution in
                CautionView(caution: caution).bareRow()
            }
            if model.outbox.items.isEmpty {
                Text("Chưa có buổi nào trên Watch.")
                    .foregroundStyle(Palette.faint)
                    .listRowInsets(.listWords)
                    .listRowBackground(Color.clear)
            }
            if let status = model.outbox.status {
                TransferCard(status: status, confirmedAt: model.outbox.confirmedAt).cardRow()
                if status.canSync { syncButton }
            }
            ForEach(model.outbox.items) { row($0).cardRow() }
        }
        .navigationTitle("Đồng bộ")
        .confirmsDeleting($deleting)
    }

    private var syncButton: some View {
        Button { Task { await model.outbox.sync() } } label: {
            Label("Đồng bộ", systemImage: "arrow.clockwise").labelStyle(.row).font(.headline).frame(maxWidth: .infinity)
        }
        .foregroundStyle(Palette.ink)
        .cardRow(fill: Palette.sunken)
    }

    private func row(_ item: TransferQueue.Item) -> some View {
        NavigationLink {
            SessionView(id: item.id)
        } label: {
            SessionRow(item: item, status: model.outbox.status)
        }
        .swipeActions {
            // The Watch draws only the sign of a swipe button, so without one it is an empty circle.
            if item.state == .acknowledged { Button("Xoá", systemImage: "trash") { deleting = item }.tint(Palette.stop) }
        }
    }
}

extension View {
    /// Offered only once the iPhone has confirmed everything, and still asked once.
    func confirmsDeleting(_ item: Binding<TransferQueue.Item?>) -> some View { modifier(DeleteConfirmation(item: item)) }
}

private struct DeleteConfirmation: ViewModifier {
    @Binding var item: TransferQueue.Item?
    @Environment(WatchModel.self) private var model

    func body(content: Content) -> some View {
        content.confirmationDialog("Xoá buổi này khỏi Watch?", isPresented: isAsking, presenting: item) { item in
            Button("Xoá", role: .destructive) { Task { await model.delete(item.id) } }
            Button("Giữ lại", role: .cancel) {}
        } message: { _ in
            Text("iPhone đã nhận đủ dữ liệu của buổi này.")
        }
    }

    private var isAsking: Binding<Bool> {
        Binding { item != nil } set: { if !$0 { item = nil } }
    }
}
