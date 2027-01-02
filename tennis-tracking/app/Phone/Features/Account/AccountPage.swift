import SwiftUI

/// Signed in: whether the sessions are on the web, and everything about the account.
@MainActor
struct AccountPage: View {
    let summary: AccountSummary
    @Binding var isAutomatic: Bool
    let onSync: () -> Void
    let onShowHidden: () -> Void
    let onPassword: () -> Void
    let onSignOut: () -> Void
    let onDelete: () -> Void
    @State private var asksToDelete = false
    @State private var isSharing = false

    var body: some View {
        VStack(spacing: Space.l) {
            sync
            web
            account
        }
        .sheet(isPresented: $isSharing) { ShareSheet(item: CloudConfig.dashboard).presentationDetents([.medium, .large]) }
        .confirmationDialog("Xoá tài khoản?", isPresented: $asksToDelete, titleVisibility: .visible) {
            Button("Xoá tài khoản và số liệu trên web", role: .destructive, action: onDelete)
        } message: {
            Text("Mất hẳn: tài khoản \(summary.email) và mọi số liệu trên web, không lấy lại được. Còn nguyên: các buổi ghi bằng iPhone này, với video và kết quả.")
        }
    }

    private var sync: some View {
        CardFrame {
            CardPart {
                VStack(alignment: .leading, spacing: Space.xs) {
                    Text(summary.title).font(.title2.bold()).accessibilityAddTraits(.isHeader)
                    Text(summary.remark).font(.subheadline).foregroundStyle(Palette.faint)
                }
                .fixedSize(horizontal: false, vertical: true)
                let button = Button("Đồng bộ ngay", action: onSync).disabled(summary.isRunning)
                if summary.needsSync { button.buttonStyle(.primary) } else { button.buttonStyle(.secondary) }
            }
            ValueRow("Đã lên web", "\(summary.online) buổi").groupRow()
            if summary.waiting > 0 { ValueRow("Đang chờ", "\(summary.waiting) buổi").groupRow() }
            ShelfRows(summary: summary, onShowHidden: onShowHidden)
            ValueRow("Lần đồng bộ gần nhất", summary.lastSync.map(Format.dayAndTime) ?? "Chưa có").groupRow()
            if summary.hasNotes {
                CardPart {
                    ShelfNotices(shelf: summary.shelf, button: "Đồng bộ ngay")
                    if summary.refused > 0 { Notice(.warning, text: "Máy chủ không nhận \(summary.refused) buổi. Các buổi khác không bị ảnh hưởng. Bấm Đồng bộ ngay để thử lại.") }
                    if summary.unreadable > 0 {
                        Notice(.warning, text: "File ghi chú của \(summary.unreadable) buổi trên máy này bị hỏng, nên app không gửi buổi ấy. Các buổi khác vẫn gửi bình thường.")
                    }
                    if summary.foreign > 0 { Notice(.info, text: "\(summary.foreign) buổi thuộc tài khoản đã gửi chúng trước đây, nên không gửi bằng tài khoản này.") }
                    if summary.fuller > 0 { Notice(.info, text: "\(summary.fuller) buổi có bản đủ hơn trên web nên app không ghi đè.") }
                }
            }
            CardPart(spacing: Space.xs) {
                Toggle("Tự đồng bộ", isOn: $isAutomatic).rowName().switchLook()
                Text("Gửi sau khi phân tích xong, khi bạn chấm hay sửa cú, và khi có mạng lại. Cùng lúc đó tải buổi mới và phần bạn sửa trên web về. Màn Xem trực tiếp gửi ngay trong lúc chơi.").smallPrint()
            }
        }
    }

    private var web: some View {
        CardFrame("Xem trên máy tính") {
            CardPart(spacing: Space.s) {
                Text("Mở trang này rồi đăng nhập bằng cùng tài khoản:").font(.subheadline)
                Text(CloudConfig.dashboard.absoluteString).font(.footnote.monospaced()).textSelection(.enabled)
            }
            Button { isSharing = true } label: { RowLabel("Gửi đường dẫn", symbol: "square.and.arrow.up", tint: Palette.signBlue, end: .none) }.buttonStyle(.row)
            TextRow("Những gì được gửi", symbol: "list.bullet", ["Có gửi: " + SentText.sent.joined(separator: "; ") + ".", "Không gửi: " + SentText.kept.joined(separator: "; ") + ".", SentText.place,
                                 "Web không giữ video và bản ghi gốc, nên không thay được bản sao lưu: đăng nhập trên iPhone khác thì các buổi về máy ấy chỉ để xem."])
        }
    }

    private var account: some View {
        CardFrame("Tài khoản", footer: "Đăng xuất: buổi ghi bằng iPhone này và số liệu trên web đều còn. Buổi tải từ web không còn trên máy; đăng nhập lại thì có lại.") {
            RowLabel("Email", summary.email, symbol: "envelope.fill", tint: Palette.signBlue, end: .none)
            Button(action: onPassword) { RowLabel("Đổi mật khẩu", symbol: "key.fill", tint: Palette.signAmber) }.buttonStyle(.row)
            Button(action: onSignOut) { RowLabel("Đăng xuất", symbol: "rectangle.portrait.and.arrow.right", tint: Palette.signGrey, end: .none) }.buttonStyle(.row)
            Button { asksToDelete = true } label: { RowLabel("Xoá tài khoản", symbol: "trash.fill", tint: Palette.signRed, end: .none) }.buttonStyle(.row)
        }
    }
}
