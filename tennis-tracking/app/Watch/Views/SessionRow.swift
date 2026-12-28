import SwiftUI
import TennisCore

/// When it was, how long, and how far it is on its way to the iPhone.
struct SessionRow: View {
    let item: TransferQueue.Item
    let isStuck: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .firstTextBaseline) {
                    date
                    Spacer(minLength: Space.s)
                    duration
                }
                VStack(alignment: .leading, spacing: 0) {
                    date
                    duration
                }
            }
            state.font(.footnote)
        }
        .padding(.vertical, Space.xs)
        .accessibilityElement(children: .combine)
    }

    private var date: some View {
        Text(item.title).font(.headline).foregroundStyle(Palette.ink).lineLimit(1)
    }

    @ViewBuilder
    private var duration: some View {
        if item.state != .damaged {
            Text(Format.spokenDuration(item.duration)).font(.footnote).foregroundStyle(Palette.faint).lineLimit(1)
        }
    }

    @ViewBuilder
    private var state: some View {
        switch item.state {
        case .sending:
            TransferBar(sent: item.sentFiles, total: item.totalFiles)
            if isStuck { Text("Chưa gửi được. Để iPhone ở gần.").foregroundStyle(Palette.warning) }
        case .waitingForAck:
            Label("Chờ iPhone xác nhận", systemImage: "clock").foregroundStyle(isStuck ? Palette.warning : Palette.faint)
        case .acknowledged:
            Label("iPhone đã nhận đủ", systemImage: "checkmark").foregroundStyle(Palette.good)
        case .damaged:
            Label("Không đọc được", systemImage: Severity.warning.symbol).foregroundStyle(Palette.warning)
        }
    }
}

extension TransferQueue.Item {
    var title: String { session.startedDate.map(Format.dayAndTime) ?? session.startedAt }
}

private struct TransferBar: View {
    let sent: Int
    let total: Int

    var body: some View {
        HStack(spacing: Space.s) {
            Capsule().fill(Palette.outline)
                .overlay(alignment: .leading) {
                    GeometryReader { proxy in
                        Capsule().fill(Palette.accent).frame(width: proxy.size.width * share)
                    }
                }
                .frame(height: 6)
            Text(verbatim: "\(sent)/\(total)").monospacedDigit().foregroundStyle(Palette.faint)
        }
        .animation(.smooth, value: sent)
        .accessibilityElement()
        .accessibilityLabel("Đã gửi \(sent) trên \(total) phần")
    }

    private var share: CGFloat { total > 0 ? CGFloat(sent) / CGFloat(total) : 0 }
}
