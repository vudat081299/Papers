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
            HStack(spacing: Space.s) {
                ShareBar(share: item.sentShare, color: Palette.accent, track: Palette.muted, height: 5)
                Text(verbatim: "\(item.sentFiles)/\(item.totalFiles)").monospacedDigit().foregroundStyle(Palette.faint)
            }
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("Đã gửi \(item.sentFiles) trên \(item.totalFiles) phần")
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
    var sentShare: Double { totalFiles > 0 ? Double(sentFiles) / Double(totalFiles) : 0 }
}
