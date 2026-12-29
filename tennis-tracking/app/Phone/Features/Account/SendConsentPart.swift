import SwiftUI

/// Before the first session goes out: what is sent, what never is. Nothing is sent until the player agrees.
@MainActor
struct SendConsentPart: View {
    let email: String
    let onAgree: () -> Void
    let onSignOut: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Space.l) {
            VStack(alignment: .leading, spacing: Space.xs) {
                Text("Gửi số liệu lên web?").font(.title2.bold()).accessibilityAddTraits(.isHeader)
                Text("Đã đăng nhập: \(email)").font(.subheadline).foregroundStyle(Palette.faint)
            }
            CardFrame {
                CardPart(spacing: Space.s) { list("Có gửi", SentText.sent, "checkmark", Palette.good) }
                CardPart(spacing: Space.s) { list("Không gửi", SentText.kept, "xmark", Palette.danger) }
            }
            Text(SentText.place).font(.footnote).foregroundStyle(Palette.faint)
            Button("Đồng ý gửi", action: onAgree).buttonStyle(.primary)
            Button("Không gửi, đăng xuất", action: onSignOut).buttonStyle(.text)
        }
        .foregroundStyle(Palette.ink)
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder private func list(_ title: String, _ lines: [String], _ symbol: String, _ ink: Color) -> some View {
        Text(title).font(.headline).accessibilityAddTraits(.isHeader)
        ForEach(lines, id: \.self) { line in
            HStack(alignment: .firstTextBaseline, spacing: Space.s) {
                Image(systemName: symbol).font(.footnote.weight(.bold)).foregroundStyle(ink).accessibilityHidden(true)
                Text(line).font(.subheadline)
            }
        }
    }
}

/// What goes to the web. The same words stand in the settings.
enum SentText {
    static let sent = [
        "Số liệu từng cú: loại, tốc độ vung, đường vung, kết quả",
        "Chỗ bạn đứng trên sân",
        "Nhịp tim và năng lượng, nếu Watch có ghi",
        "Ngày giờ, tên bài tập, loại máy đã dùng",
    ]
    static let kept = ["Video và tiếng", "Mẫu cảm biến gốc của Watch"]
    static let place = "Số liệu nằm trên máy chủ của app, dùng Supabase. Người dùng khác không xem được. Bạn tắt đồng bộ hoặc xoá tài khoản bất cứ lúc nào."
}
