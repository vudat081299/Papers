import SwiftUI
import TennisCore

/// When it was, and how much of it the iPhone has. The reasons are said once for all, in `TransferCard`.
struct SessionRow: View {
    let item: TransferQueue.Item
    let status: TransferStatus?

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.s) {
            Text(item.title).font(.headline).foregroundStyle(Palette.ink)
            Spacer(minLength: 0)
            mark.font(.footnote.weight(.semibold)).monospacedDigit().lineLimit(1).fixedSize()
        }
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder
    private var mark: some View {
        switch item.state {
        case .acknowledged:
            Image(systemName: "checkmark").foregroundStyle(Palette.good).accessibilityLabel("iPhone đã nhận đủ")
        case .damaged:
            Image(systemName: Severity.warning.symbol).foregroundStyle(Palette.warning).accessibilityLabel("Không đọc được")
        case .sending, .waitingForAck:
            if status == .asking {
                Text("…").foregroundStyle(Palette.faint).accessibilityLabel("Đang hỏi iPhone")
            } else if item.share > 0 {
                Text(Format.percent(item.share)).foregroundStyle(status?.canSync == false ? Palette.accent : Palette.faint).accessibilityLabel("Đã gửi \(Format.percent(item.share))")
            } else {
                Text("Chờ").foregroundStyle(Palette.faint)
            }
        }
    }
}

extension TransferQueue.Item {
    var title: String { session.startedDate.map(Format.dayAndTime) ?? session.startedAt }
}
