import SwiftUI
import TennisCore

/// The picture of the session that has just ended, and how far it is on its way to the iPhone.
struct OverView: View {
    let summary: PlaySummary
    /// `nil` until its files are listed.
    let transfer: TransferQueue.Item?
    /// Of all sessions together: why nothing moves.
    let status: TransferStatus?
    let openList: () -> Void
    /// `nil` when the session cannot go on from here.
    let goOn: (() -> Void)?
    var body: some View {
        Dial(mood: .over, ring: .session(summary.series, isLive: false)) {
            Text(headline).dialTitle(size: 44).foregroundStyle(Palette.ink)
            Text(detail).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
            Button(action: openList) { progress }
                .buttonStyle(.plain)
                .accessibilityHint("Xem các buổi trên Watch")
            if let goOn { Button("Ghi tiếp", action: goOn).buttonStyle(PillButtonStyle(role: .quiet)) }
        }
    }

    private var duration: String { Format.spokenDuration(summary.seconds) }
    private var headline: String { summary.swings.map(Format.count) ?? duration }

    private var detail: String {
        if summary.swings != nil { return "nhịp vung · \(duration)" }
        return summary.marks > 0 ? "\(summary.marks) lần Mark" : "Đã ghi xong"
    }

    private var progress: some View {
        VStack(spacing: Space.xs) {
            // The words below say the same when a button needs the room.
            if goOn == nil, let transfer, transfer.state == .sending {
                ShareBar(share: transfer.share, color: status?.canSync == true ? Palette.faint : Palette.accent, track: Palette.muted, height: 5).frame(width: 68)
            }
            news.font(.footnote.weight(.semibold))
        }
        .padding(.top, Space.xs)
        .contentShape(Rectangle().inset(by: -Space.s))
    }

    private var news: Text {
        switch transfer?.state {
        case nil: return Text("Chuẩn bị gửi…").foregroundStyle(Palette.faint)
        case .sending, .waitingForAck:
            if let status, status.canSync { return Text(status.title).foregroundStyle(status.ink) }
            if transfer?.state == .waitingForAck { return Text("Chờ iPhone").foregroundStyle(Palette.faint) }
            return Text("Gửi \(Format.percent(transfer?.share ?? 0))").foregroundStyle(Palette.accent)
        case .acknowledged: return Text("Đã gửi đủ").foregroundStyle(Palette.good)
        case .damaged: return Text("Không đọc được").foregroundStyle(Palette.warning)
        }
    }
}
