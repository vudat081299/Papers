import SwiftUI

/// The way to the account in the settings.
@MainActor
struct AccountRow: View {
    let cloud: CloudCenter

    var body: some View {
        NavigationLink { AccountView(cloud: cloud) } label: {
            OpenRow(padding: 0) { TwoLines(title, detail, isSmall: true).frame(maxWidth: .infinity, alignment: .leading) }.foregroundStyle(Palette.ink)
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
    }

    private var title: String { cloud.account?.email ?? (cloud.hasLostLogin ? "Đăng nhập lại" : "Xem số liệu trên web") }

    private var detail: String {
        guard cloud.isOpen else { return "Chưa mở" }
        guard let summary = AccountSummary(cloud) else { return "Đăng nhập hoặc tạo tài khoản, không bắt buộc" }
        return cloud.hasAgreed ? summary.title : "Chưa gửi gì lên web"
    }
}
