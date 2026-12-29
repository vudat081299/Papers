import SwiftUI
import UIKit

/// The steps of `AccountForm`. Typing goes from field to field with the key of the keyboard.
@MainActor
struct AccountFormView: View {
    private enum Field { case email, password }

    @Bindable var form: AccountForm
    @FocusState private var field: Field?

    var body: some View {
        VStack(alignment: .leading, spacing: Space.l) {
            VStack(alignment: .leading, spacing: Space.xs) {
                Text(title).font(.title2.bold()).accessibilityAddTraits(.isHeader)
                Text(remark).font(.subheadline).foregroundStyle(Palette.faint)
            }
            .fixedSize(horizontal: false, vertical: true)
            fields
            if let problem = form.problem { Notice(.error, text: problem) }
            if let note = form.note { Notice(.good, text: note) }
            Button(action: goOn) { if form.isBusy { ProgressView().tint(Palette.faint).accessibilityLabel("Đang gửi") } else { Text(button) } }
                .buttonStyle(.primary)
                .disabled(!form.canSend)
            others
            if form.step == .confirm {
                Text("Không thấy email? Xem thư rác. Email này đã có tài khoản từ trước thì không có email mới: hãy đăng nhập.")
                    .font(.footnote).foregroundStyle(Palette.faint).fixedSize(horizontal: false, vertical: true)
            }
        }
        .foregroundStyle(Palette.ink)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    // MARK: Fields

    @ViewBuilder private var fields: some View {
        switch form.step {
        case .signIn: emailField(then: .next); passwordField("Mật khẩu", .password)
        case .signUp: emailField(then: .next); passwordField("Mật khẩu mới, từ \(AccountForm.shortestPassword) ký tự", .newPassword)
        case .recover: emailField(then: .send)
        case .confirm, .recoverSent: EmptyView()
        }
    }

    private func emailField(then key: SubmitLabel) -> some View {
        FieldFrame("Email") {
            TextField("Email", text: $form.email, prompt: Text(verbatim: "ban@example.com"))
                .textContentType(.username)
                .keyboardType(.emailAddress)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .focused($field, equals: .email)
                .submitLabel(key)
                .onSubmit { if form.step == .recover { send() } else { field = .password } }
        }
    }

    private func passwordField(_ title: String, _ content: UITextContentType) -> some View {
        FieldFrame(title) {
            SecureField(title, text: $form.password, prompt: Text(verbatim: ""))
                .textContentType(content)
                .focused($field, equals: .password)
                .submitLabel(.go)
                .onSubmit(send)
        }
    }

    // MARK: Words

    private var title: String {
        switch form.step {
        case .signIn: return "Đăng nhập"
        case .signUp: return "Tạo tài khoản"
        case .recover: return "Đặt lại mật khẩu"
        case .confirm: return "Xác nhận email"
        case .recoverSent: return "Xem email của bạn"
        }
    }

    private var remark: String {
        switch form.step {
        case .signIn: return "Để xem số liệu các buổi trên trang web. Không đăng nhập, app vẫn chạy đủ."
        case .signUp: return "Chỉ cần email và mật khẩu. Đăng nhập xong, app hỏi bạn trước khi gửi số liệu."
        case .recover: return "Bạn nhận một email có đường dẫn để đặt mật khẩu mới."
        case .confirm: return "Bấm vào đường dẫn trong email gửi tới \(form.email), rồi quay lại đây."
        case .recoverSent: return "Nếu \(form.email) có tài khoản, email có đường dẫn để đặt mật khẩu mới đã được gửi. Đặt xong, hãy đăng nhập lại ở đây."
        }
    }

    private var button: String {
        switch form.step {
        case .signIn: return "Đăng nhập"
        case .signUp: return "Tạo tài khoản"
        case .recover: return "Gửi email"
        case .confirm: return "Tôi đã xác nhận"
        case .recoverSent: return "Quay lại đăng nhập"
        }
    }

    @ViewBuilder private var others: some View {
        VStack(alignment: .leading, spacing: 0) {
            switch form.step {
            case .signIn:
                Button("Tạo tài khoản mới") { form.go(to: .signUp) }
                Button("Quên mật khẩu") { form.go(to: .recover) }
            case .signUp, .recover:
                Button("Quay lại đăng nhập") { form.go(to: .signIn) }
            case .recoverSent:
                Button("Gửi lại email", action: send)
            case .confirm:
                Button("Gửi lại email") { Task { await form.sendConfirmationAgain() } }
                Button("Quay lại đăng nhập") { form.go(to: .signIn) }
            }
        }
        .buttonStyle(.text)
        .disabled(form.isBusy)
    }

    /// Once the e-mail is on its way, signing in is next; sending it again is the exception.
    private func goOn() { if form.step == .recoverSent { form.go(to: .signIn) } else { send() } }

    private func send() {
        guard form.canSend else { return }
        field = nil
        Task { await form.send() }
    }
}

/// The name of a field stays in sight while it is filled in.
@MainActor
struct FieldFrame<Input: View>: View {
    let title: String
    let input: Input

    init(_ title: String, @ViewBuilder input: () -> Input) {
        self.title = title
        self.input = input()
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            // The field says the same to VoiceOver.
            Text(title).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint).accessibilityHidden(true)
            input.inputField()
        }
    }
}
