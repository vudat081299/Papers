import SwiftUI
import TennisCore

struct SyncView: View {
    @Environment(WatchModel.self) private var model
    @State private var deleting: TransferQueue.Item?

    var body: some View {
        List {
            if let problem = model.problem {
                Banner(text: problem.message, symbol: "exclamationmark.triangle.fill", tint: .orange) { model.dismissProblem() }
                    .listRowBackground(Color.clear)
            }
            if let notice = model.notice {
                Banner(text: notice, symbol: "info.circle.fill", tint: .blue) { model.dismissNotice() }
                    .listRowBackground(Color.clear)
            }
            if model.items.isEmpty {
                Text("Chưa có phiên nào trên Watch.").font(.footnote).foregroundStyle(.secondary)
            }
            ForEach(model.items) { item in
                SyncRow(item: item, sendAgain: { Task { await model.sendAgain(item.id) } }, delete: { deleting = item })
            }
        }
        .navigationTitle("Đồng bộ")
        .confirmationDialog("Xoá phiên này khỏi Watch?", isPresented: isDeleting, presenting: deleting) { item in
            Button("Xoá", role: .destructive) { Task { await model.delete(item.id) } }
            Button("Giữ lại", role: .cancel) {}
        } message: { _ in
            Text("iPhone đã nhận đủ dữ liệu của phiên này.")
        }
    }

    private var isDeleting: Binding<Bool> {
        Binding { deleting != nil } set: { if !$0 { deleting = nil } }
    }
}

private struct SyncRow: View {
    let item: TransferQueue.Item
    let sendAgain: () -> Void
    let delete: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title).font(.headline)
            if item.state != .damaged {
                Text(details).font(.caption2).foregroundStyle(.secondary)
            }
            status.font(.footnote)
            switch item.state {
            case .sending, .waitingForAck: Button("Gửi lại", action: sendAgain)
            case .acknowledged: Button("Xoá", role: .destructive, action: delete)
            case .damaged: EmptyView()
            }
        }
        // Several controls in one row: without a style of their own the whole row triggers all of them.
        .buttonStyle(.bordered)
    }

    private var title: String {
        item.session.startedDate?.formatted(.dateTime.day().month(.defaultDigits).hour().minute().locale(Locale(identifier: "vi_VN"))) ?? item.session.startedAt
    }

    private var details: String {
        let minutes = (item.duration / 60).formatted(.number.precision(.fractionLength(0...1)))
        let gaps = item.gapCount > 0 ? " · \(item.gapCount) khoảng trống" : ""
        return "\(minutes) phút · \(item.sampleCount.formatted()) mẫu\(gaps)"
    }

    @ViewBuilder
    private var status: some View {
        switch item.state {
        case .sending:
            ProgressView(value: Double(item.sentFiles), total: Double(max(1, item.totalFiles))) {
                Text("Đã gửi \(item.sentFiles)/\(item.totalFiles) file").fixedSize(horizontal: false, vertical: true)
            }
        case .waitingForAck:
            Label("Đã gửi, chờ iPhone xác nhận", systemImage: "clock")
        case .acknowledged:
            Label("iPhone đã nhận đủ", systemImage: "checkmark.circle.fill").foregroundStyle(.green)
        case .damaged:
            Label("Không đọc được bản ghi. App vẫn giữ file.", systemImage: "exclamationmark.triangle.fill").foregroundStyle(.orange)
        }
    }
}
