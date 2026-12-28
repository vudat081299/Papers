import SwiftUI
import TennisCore

/// One session on the Watch: what it holds and what can be done with it.
struct SessionView: View {
    let id: String
    @Environment(WatchModel.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var deleting: TransferQueue.Item?

    var body: some View {
        List {
            if let item { rows(item) }
        }
        .navigationTitle("Buổi")
        .confirmsDeleting($deleting)
        .onChange(of: item == nil) { dismiss() }
    }

    private var item: TransferQueue.Item? { model.outbox.items.first { $0.id == id } }

    @ViewBuilder
    private func rows(_ item: TransferQueue.Item) -> some View {
        DetailRow(title: "Bắt đầu lúc", value: item.title)
        DetailRow(title: "Gửi sang iPhone", value: state(item))
        if item.state != .damaged {
            DetailRow(title: "Đã ghi", value: recorded(item))
        }
        if item.isOnItsWay { SendAgainButton(id: id) }
        if item.state == .acknowledged {
            Button("Xoá khỏi Watch", systemImage: "trash", role: .destructive) { deleting = item }
        }
    }

    private func state(_ item: TransferQueue.Item) -> String {
        switch item.state {
        case .sending: return "Đã gửi \(item.sentFiles)/\(item.totalFiles) phần"
        case .waitingForAck: return "Đã gửi, chờ iPhone xác nhận"
        case .acknowledged: return "iPhone đã nhận đủ"
        case .damaged: return "Không đọc được bản ghi. App vẫn giữ file."
        }
    }

    private func recorded(_ item: TransferQueue.Item) -> String {
        let gaps = item.gapCount > 0 ? ", \(item.gapCount) khoảng trống" : ""
        return "\(Format.spokenDuration(item.duration)), \(Format.number(Double(item.sampleCount))) mẫu\(gaps)"
    }
}
