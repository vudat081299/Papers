import SwiftUI

/// Signed in: whether the sessions are on the web, and everything about the account.
@MainActor
struct AccountPage: View {
    let summary: AccountSummary
    @Binding var isAutomatic: Bool
    let onSync: () -> Void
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
            Text("Mất hẳn: tài khoản \(summary.email) và mọi số liệu trên web, không lấy lại được. Còn nguyên: các buổi, video và kết quả trong iPhone này.")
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
            CardPart {
                ValueRow("Đã lên web", "\(summary.online) buổi")
                if summary.waiting > 0 { ValueRow("Đang chờ", "\(summary.waiting) buổi") }
                ValueRow("Lần đồng bộ gần nhất", summary.lastSync.map(Format.dayAndTime) ?? "Chưa có")
            }
            if summary.refused + summary.foreign + summary.unreadable > 0 {
                CardPart {
                    if summary.refused > 0 { Notice(.warning, text: "Máy chủ không nhận \(summary.refused) buổi. Các buổi khác không bị ảnh hưởng. Bấm Đồng bộ ngay để thử lại.") }
                    if summary.unreadable > 0 {
                        Notice(.warning, text: "File ghi chú của \(summary.unreadable) buổi trên máy này bị hỏng, nên app không gửi buổi ấy. Các buổi khác vẫn gửi bình thường.")
                    }
                    if summary.foreign > 0 { Notice(.info, text: "\(summary.foreign) buổi thuộc tài khoản đã gửi chúng trước đây, nên không gửi bằng tài khoản này.") }
                }
            }
            CardPart(spacing: Space.xs) {
                Toggle("Tự đồng bộ", isOn: $isAutomatic).font(.body).tint(Palette.good)
                Text("Gửi sau khi phân tích xong, khi bạn chấm hay sửa cú, và khi có mạng lại. Màn Xem trực tiếp gửi ngay trong lúc chơi.").font(.footnote).foregroundStyle(Palette.faint)
            }
        }
    }

    private var web: some View {
        CardFrame("Xem trên máy tính") {
            CardPart(spacing: Space.s) {
                Text("Mở trang này rồi đăng nhập bằng cùng tài khoản:").font(.subheadline)
                Text(CloudConfig.dashboard.absoluteString).font(.footnote.monospaced()).textSelection(.enabled)
                Button("Gửi đường dẫn") { isSharing = true }.buttonStyle(.secondary)
            }
            CardPart { MoreText(["Có gửi: " + SentText.sent.joined(separator: "; ") + ".", "Không gửi: " + SentText.kept.joined(separator: "; ") + ".", SentText.place,
                                 "Trang web chỉ để xem, không phải bản sao lưu: đăng nhập trên iPhone khác thì các buổi không về máy ấy."], title: "Những gì được gửi") }
        }
    }

    private var account: some View {
        CardFrame("Tài khoản") {
            CardPart { ValueRow("Email", summary.email) }
            CardPart(spacing: 0) {
                Button("Đổi mật khẩu", action: onPassword).buttonStyle(.text)
                Button("Đăng xuất", action: onSignOut).buttonStyle(.text)
                Text("Đăng xuất: số liệu trong iPhone và trên web đều còn.").font(.footnote).foregroundStyle(Palette.faint)
            }
            CardPart { Button("Xoá tài khoản") { asksToDelete = true }.buttonStyle(.text(Palette.danger)).tightTouch() }
        }
    }
}
