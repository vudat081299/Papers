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
                CardPart(spacing: Space.s) { list("Không gửi", SentText.kept, "xmark", Palette.faint) }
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
        "Số liệu từng cú: loại, tốc độ và đường đi của cổ tay, tư thế cẳng tay lúc vào bóng, kết quả",
        "Chỗ bạn đứng và đường chạy trên sân",
        "Nhịp tim, năng lượng và quãng đường, nếu Watch có ghi",
        "Nhịp tim tối đa bạn đặt trong Cài đặt, không có năm sinh",
        "Ngày giờ, đoạn có bóng, tên bài tập, tay cầm vợt, loại máy đã dùng",
        "Một mã người chơi ngẫu nhiên, để web biết các buổi là của cùng một người; không phải tên bạn",
        "Các thử nghiệm và kết luận app rút ra từ mọi buổi",
        "Khi mở màn Xem trực tiếp: tốc độ cổ tay, nhịp tim và từng cú, gửi ngay trong lúc chơi",
    ]
    static let kept = ["Video và tiếng", "Mẫu cảm biến gốc của Watch"]
    static let place = "Số liệu nằm trên máy chủ của app, dùng Supabase. Người dùng khác không xem được; người quản lý máy chủ thì có thể. Bạn tắt đồng bộ hoặc xoá tài khoản bất cứ lúc nào."
}
