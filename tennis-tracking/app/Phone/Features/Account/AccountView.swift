import SwiftUI

/// The account, whatever stands with it: not opened by the owner of the app, signed out, asked for consent, signed in.
@MainActor
struct AccountView: View {
    let cloud: CloudCenter
    @State private var form: AccountForm
    @State private var isChangingPassword = false
    @State private var isLeaving = false
    @State private var problem: String?

    init(cloud: CloudCenter) {
        self.cloud = cloud
        _form = State(initialValue: AccountForm(cloud: cloud))
    }

    var body: some View {
        ScrollView { content.padding(Space.l).disabled(isLeaving) }
            .plainPage("Tài khoản")
            .scrollDismissesKeyboard(.interactively)
            .sheet(isPresented: $isChangingPassword) {
                if let account = cloud.account, let client = cloud.client { ChangePasswordView(account: account, client: client) }
            }
            .errorAlert("Chưa xoá được tài khoản", message: $problem)
    }

    @ViewBuilder private var content: some View {
        if !cloud.isOpen {
            AccountClosedPart()
        } else if let summary = AccountSummary(cloud) {
            if cloud.hasAgreed {
                AccountPage(summary: summary, isAutomatic: Binding(get: { cloud.ledger.isAutomatic }, set: { isOn in Task { await cloud.setAutomatic(isOn) } }),
                            onSync: { Task { await cloud.syncNow() } }, onShowHidden: { Task { await cloud.showHidden() } },
                            onPassword: { isChangingPassword = true }, onSignOut: signOut, onDelete: delete)
            } else {
                VStack(spacing: Space.xl) {
                    SendConsentPart(email: summary.email, onAgree: { Task { await cloud.agree() } }, onSignOut: signOut)
                    FetchOnlyPart(summary: summary, onFetch: { Task { await cloud.syncNow() } }, onShowHidden: { Task { await cloud.showHidden() } })
                }
            }
        } else {
            VStack(spacing: Space.l) {
                if cloud.hasLostLogin { Notice(.warning, title: "Phiên đăng nhập đã hết", text: "Các buổi trong iPhone còn nguyên. Đăng nhập lại để gửi tiếp lên web.") }
                AccountFormView(form: form)
            }
        }
    }

    private func signOut() { leave { await cloud.signOut() } }

    private func delete() {
        leave {
            do { try await cloud.deleteAccount() } catch { problem = AccountText.problem(error) }
        }
    }

    private func leave(_ work: @escaping @MainActor () async -> Void) {
        isLeaving = true
        Task {
            await work()
            isLeaving = false
        }
    }
}

/// The owner of the app has not opened a server yet.
@MainActor
struct AccountClosedPart: View {
    var body: some View {
        EmptyState("Tài khoản chưa mở", text: "Bản app này chưa nối với máy chủ. Mọi phần khác vẫn chạy đủ. Muốn xem trên máy tính, hãy dùng Xuất cho máy tính.")
    }
}
