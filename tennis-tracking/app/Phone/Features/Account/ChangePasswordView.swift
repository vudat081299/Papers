import SwiftUI

@MainActor
struct ChangePasswordView: View {
    private enum Field { case old, new }

    let account: CloudAccount
    let client: CloudClient
    @State private var old = ""
    @State private var new = ""
    @State private var isBusy = false
    @State private var problem: String?
    @FocusState private var field: Field?
    @Environment(\.dismiss) private var dismiss

    private var canSave: Bool { !isBusy && !old.isEmpty && new.count >= AccountForm.shortestPassword }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: Space.l) {
                    // The password app needs to know whose passwords these are.
                    Text(account.email).font(.subheadline).foregroundStyle(Palette.faint).textContentType(.username)
                    FieldFrame("Mật khẩu hiện tại") {
                        SecureField("Mật khẩu hiện tại", text: $old, prompt: Text(verbatim: "")).textContentType(.password)
                            .focused($field, equals: .old).submitLabel(.next).onSubmit { field = .new }
                    }
                    FieldFrame(newTitle) {
                        SecureField(newTitle, text: $new, prompt: Text(verbatim: "")).textContentType(.newPassword)
                            .focused($field, equals: .new).submitLabel(.done).onSubmit(save)
                    }
                    if let problem { Notice(.error, text: problem) }
                    Text("Đổi xong, các máy khác đang đăng nhập phải đăng nhập lại.").font(.footnote).foregroundStyle(Palette.faint)
                }
                .foregroundStyle(Palette.ink)
                .padding(Space.l)
            }
            .screenBackground()
            .navigationTitle("Đổi mật khẩu")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Huỷ") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) { Button(isBusy ? "Đang lưu…" : "Lưu", action: save).disabled(!canSave) }
            }
        }
        .interactiveDismissDisabled(isBusy)
    }

    private let newTitle = "Mật khẩu mới, từ \(AccountForm.shortestPassword) ký tự"

    private func save() {
        guard canSave else { return }
        (isBusy, problem) = (true, nil)
        Task {
            do {
                try await client.changePassword(from: old, to: new, of: account)
                dismiss()
            } catch CloudError.refused(_, "invalid_credentials") {
                problem = "Mật khẩu hiện tại chưa đúng."
            } catch {
                problem = AccountText.problem(error)
            }
            isBusy = false
        }
    }
}
