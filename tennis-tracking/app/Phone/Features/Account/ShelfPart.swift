import SwiftUI

/// The sessions that are only on the web: how many are here to look at, and the way back for those put away.
@MainActor
struct ShelfRows: View {
    let summary: AccountSummary
    let onShowHidden: () -> Void

    var body: some View {
        if summary.shelf.shown > 0 { ValueRow("Tải từ web để xem", "\(summary.shelf.shown) buổi").groupRow() }
        if summary.shelf.hidden > 0 {
            SideBySide(alignment: .center) { TwoLines("Không hiện trên máy này", "\(summary.shelf.hidden) buổi") } trailing: {
                Button("Hiện lại", action: onShowHidden).buttonStyle(.text).disabled(summary.isRunning)
            }
            .groupRow()
        }
    }
}

/// Why some of them cannot be looked at here. `button`: the one that tries again.
@MainActor
struct ShelfNotices: View {
    let shelf: CloudCenter.Shelf
    let button: String

    var body: some View {
        if shelf.unfetched > 0 { Notice(.warning, text: "iPhone sắp hết chỗ nên chưa tải nốt \(shelf.unfetched) buổi. Xoá bớt video hoặc buổi cũ rồi bấm \(button).") }
        if shelf.unread > 0 { Notice(.info, text: "\(shelf.unread) buổi trên web cần bản app mới hơn để xem. Trên Tennis Dashboard vẫn xem được.") }
    }
}

/// For somebody who has not agreed to send: what is on the web already comes here all the same.
@MainActor
struct FetchOnlyPart: View {
    let summary: AccountSummary
    let onFetch: () -> Void
    let onShowHidden: () -> Void

    private static let button = "Tải về ngay"

    var body: some View {
        CardFrame("Chỉ tải về xem", footer: "Chưa đồng ý thì app không gửi gì. Buổi đã có trên web vẫn tải về máy này để xem.") {
            ShelfRows(summary: summary, onShowHidden: onShowHidden)
            CardPart {
                if let problem = summary.problem { Notice(.warning, text: problem) }
                ShelfNotices(shelf: summary.shelf, button: Self.button)
                Button(action: onFetch) { BusyLabel(Self.button, isBusy: summary.isRunning) }.buttonStyle(.secondary).disabled(summary.isRunning)
            }
        }
    }
}
