import SwiftUI

/// How far the file is, and what to do with it on the computer.
@MainActor
struct WebExportPage: View {
    private static let dashboard = "https://vudat081299.github.io/Papers/pages/tennis-dashboard.html"

    let phase: WebExportModel.Phase
    /// Every session, not a single one.
    let isWholeCollection: Bool
    let unfinishedNote: String?
    let onSend: () -> Void
    let onRetry: () -> Void

    var body: some View {
        HeroPage {
            status.padding(.horizontal, Space.page).padding(.top, Space.s)
        } content: {
            notices
            guide
        }
        .tint(Palette.accent)
    }

    @ViewBuilder private var status: some View {
        VStack(alignment: .leading, spacing: Space.l) {
            switch phase {
            case .idle, .running:
                HeroTitle("Một chút thôi", "Đang gom số liệu")
                progress.tint(Palette.onNight).font(.subheadline)
            case .ready(let output):
                HeroTitle("\(output.sessions) buổi, \(output.strokes) cú", "File đã sẵn sàng")
                Button("Gửi file", action: onSend).buttonStyle(.onNight)
            case .failed(let text):
                HeroTitle("Có lỗi", "Chưa tạo được file")
                Text(text).font(.subheadline).foregroundStyle(Palette.onNightFaint)
                Button("Thử lại", action: onRetry).buttonStyle(.onNight)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder private var progress: some View {
        if case .running(let done, let total) = phase, total > 1 {
            ProgressView(value: Double(done), total: Double(total)) {
                Text(done < total ? "Buổi \(done + 1) trên \(total)" : "Đang tính câu trả lời từ \(total) buổi")
            }
        } else {
            ProgressView().frame(maxWidth: .infinity)
        }
    }

    @ViewBuilder private var notices: some View {
        VStack(spacing: Space.m) {
            if let unfinishedNote { Notice(.info, text: unfinishedNote) }
            if case .ready(let output) = phase, output.unreadable > 0 {
                Notice(.warning, text: "\(output.unreadable) buổi không có trong file vì không đọc được. Các buổi khác không bị ảnh hưởng.")
            }
        }
        .padding(.bottom, Space.m)
    }

    private var guide: some View {
        PagePart("Xem trên máy tính", isFirst: true) {
            Text("Gửi file sang máy tính bằng AirDrop, hoặc lưu vào Tệp. Trên máy tính, mở trang Tennis Dashboard rồi chọn file này:").font(.subheadline)
            Text(Self.dashboard).font(.subheadline.monospaced()).textSelection(.enabled)
            Text("File chỉ có số liệu của các cú, không có video và tiếng.").font(.subheadline)
            if !isWholeCollection {
                Text("File của một buổi không có phần Trả lời, vì phần ấy cần mọi buổi. Muốn có, hãy xuất từ trang Buổi chơi.")
                    .font(.footnote).foregroundStyle(Palette.faint)
            }
        }
    }
}
