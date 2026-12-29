import Foundation

/// What a refusal of the server means for the player.
enum AccountText {
    static func problem(_ error: Error) -> String {
        guard let error = error as? CloudError else { return "Chưa làm được việc này. Hãy thử lại." }
        switch error {
        case .offline: return "Không nối được với máy chủ. Kiểm tra mạng rồi thử lại."
        case .unreadable: return "Mạng này chưa nối tới được máy chủ. Nếu là Wi-Fi công cộng, hãy đăng nhập Wi-Fi trước."
        case .signedOut: return "Phiên đăng nhập đã hết. Hãy đăng nhập lại."
        case .locked: return "iPhone chưa cho đọc thông tin đăng nhập. Hãy mở khoá máy rồi thử lại."
        case .refused(let status, let code): return refusal(status, code)
        }
    }

    private static func refusal(_ status: Int, _ code: String?) -> String {
        switch code {
        case "invalid_credentials", "invalid_grant": return "Email hoặc mật khẩu chưa đúng."
        case "email_not_confirmed": return "Email này chưa được xác nhận. Hãy bấm vào đường dẫn trong email."
        case "user_already_exists", "email_exists": return "Email này đã có tài khoản. Hãy đăng nhập, hoặc đặt lại mật khẩu nếu bạn quên."
        case "weak_password": return "Mật khẩu này quá ngắn hoặc dễ đoán. Hãy dùng mật khẩu dài hơn, có cả chữ và số."
        case "same_password": return "Mật khẩu mới phải khác mật khẩu cũ."
        case "current_password_invalid", "current_password_required": return "Mật khẩu hiện tại chưa đúng."
        case "email_address_invalid", "validation_failed": return "Địa chỉ email này không dùng được. Hãy kiểm tra lại."
        case "email_address_not_authorized": return "Máy chủ chưa gửi được email tới địa chỉ này. Hãy báo cho chủ app."
        case "over_email_send_rate_limit": return "Máy chủ vừa gửi quá nhiều email. Hãy thử lại sau khoảng một giờ."
        case "over_request_rate_limit": return "Bạn vừa thử quá nhiều lần. Hãy đợi vài phút rồi thử lại."
        case "signup_disabled", "email_provider_disabled": return "Máy chủ hiện không nhận tài khoản mới."
        case "user_banned": return "Tài khoản này đang bị khoá."
        default: break
        }
        if status == 429 { return "Bạn vừa thử quá nhiều lần. Hãy đợi vài phút rồi thử lại." }
        if status >= 500 { return "Máy chủ đang gặp lỗi. Hãy thử lại sau." }
        return "Máy chủ chưa nhận yêu cầu này. Hãy thử lại sau."
    }
}
