import SwiftUI

/// The way to the account in the settings.
@MainActor
struct AccountRow: View {
    let cloud: CloudCenter

    var body: some View {
        NavigationLink { AccountView(cloud: cloud) } label: {
            HStack(spacing: Space.m) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(title).font(.body)
                    Text(detail).font(.footnote).foregroundStyle(Palette.faint)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                Image(systemName: "chevron.right").font(.footnote.weight(.bold)).foregroundStyle(Palette.faint).accessibilityHidden(true)
            }
            .foregroundStyle(Palette.ink)
            .multilineTextAlignment(.leading)
            .frame(minHeight: Touch.small)
            .contentShape(Rectangle())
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
