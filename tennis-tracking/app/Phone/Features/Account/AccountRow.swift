import SwiftUI

/// The way to the account in the settings.
@MainActor
struct AccountRow: View {
    let cloud: CloudCenter

    var body: some View {
        NavigationLink { AccountView(cloud: cloud) } label: {
            RowLabel(cloud.entry, detail, symbol: "person.fill", tint: Palette.signBlue)
        }
        .buttonStyle(.row)
        .accessibilityElement(children: .combine)
    }

    private var detail: String {
        guard cloud.isOpen else { return "Chưa mở" }
        guard let summary = AccountSummary(cloud) else { return "Để xem số liệu trên web, không bắt buộc" }
        return cloud.hasAgreed ? summary.title : "Chưa gửi gì lên web"
    }
}

extension CloudCenter {
    /// What the ways to the account are called.
    var entry: String { account?.email ?? (hasLostLogin ? "Đăng nhập lại" : "Đăng nhập") }
}

/// The account over another page.
@MainActor
struct AccountSheet: View {
    let cloud: CloudCenter
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            AccountView(cloud: cloud).toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Đóng") { dismiss() } }
            }
        }
    }
}
