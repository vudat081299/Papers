import SwiftUI
import TennisCore

/// The picture of the session that has just ended, and how far it is on its way to the iPhone.
struct OverView: View {
    let summary: PlaySummary
    /// `nil` until its files are listed.
    let transfer: TransferQueue.Item?
    let isStuck: Bool
    let openList: () -> Void

    var body: some View {
        Dial(mood: .over, ring: .session(summary.series, isLive: false)) {
            Text(headline).dialTitle(size: 44).foregroundStyle(Palette.ink)
            Text(detail).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
            Button(action: openList) { progress }
                .buttonStyle(.plain)
                .accessibilityHint("Xem các buổi trên Watch")
        }
    }

    private var duration: String { Format.spokenDuration(summary.seconds) }
    private var headline: String { summary.swings.map { Format.number(Double($0)) } ?? duration }

    private var detail: String {
        if summary.swings != nil { return "nhịp vung · \(duration)" }
        return summary.marks > 0 ? "\(summary.marks) lần Mark" : "Đã ghi xong"
    }

    private var progress: some View {
        VStack(spacing: Space.xs) {
            if let transfer, transfer.state == .sending {
                ShareBar(share: transfer.sentShare).frame(width: 68)
            }
            news.font(.footnote.weight(.semibold))
        }
        .padding(.top, Space.xs)
        .contentShape(Rectangle().inset(by: -Space.s))
    }

    private var news: Text {
        switch transfer?.state {
        case nil: return Text("Chuẩn bị gửi…").foregroundStyle(Palette.faint)
        case .sending where isStuck: return Text("Chưa gửi được").foregroundStyle(Palette.warning)
        case .sending: return Text("Đang gửi \(Format.percent(transfer?.sentShare ?? 0))").foregroundStyle(Palette.accent)
        case .waitingForAck: return Text("Chờ iPhone xác nhận").foregroundStyle(isStuck ? Palette.warning : Palette.faint)
        case .acknowledged: return Text("iPhone đã nhận đủ").foregroundStyle(Palette.good)
        case .damaged: return Text("Không đọc được").foregroundStyle(Palette.warning)
        }
    }
}
