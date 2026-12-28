import SwiftUI
import TennisCore

/// Makes the file at once and opens the share sheet when it is ready. `session` is `nil` for every session.
@MainActor
struct WebExportView: View {
    private static let page = "https://vudat081299.github.io/Papers/pages/tennis-dashboard.html"

    private let app: AppModel
    private let session: String?
    @State private var model: WebExportModel
    @State private var isSharing = false
    @Environment(\.dismiss) private var dismiss

    init(app: AppModel, session: String? = nil) {
        self.app = app
        self.session = session
        _model = State(initialValue: WebExportModel(exporter: WebExporter(repository: app.repository, trials: app.trials), session: session))
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    Card { status }
                    if let unfinishedNote { Notice(level: .info, text: unfinishedNote) }
                    if let output = model.output, output.unreadable > 0 {
                        Notice(level: .warning, text: "\(output.unreadable) buổi không có trong file vì không đọc được. Các buổi khác không bị ảnh hưởng.")
                    }
                    guide
                }
                .padding(16)
            }
            .background(Color(.systemGroupedBackground))
            .navigationTitle("Xuất cho máy tính")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button(isRunning ? "Huỷ" : "Đóng") { dismiss() } }
            }
        }
        .sheet(isPresented: $isSharing) {
            if let output = model.output { ShareSheet(item: output.url).presentationDetents([.medium, .large]) }
        }
        .onAppear { model.start() }
        .onChange(of: model.output) { _, output in
            guard output != nil else { return }
            Task {
                // A small file is ready while this screen still slides in, and then a second one may not open.
                try? await Task.sleep(for: .seconds(0.6))
                isSharing = model.output != nil
            }
        }
        .onDisappear { model.close() }
    }

    @ViewBuilder private var status: some View {
        switch model.phase {
        case .idle, .running:
            if case .running(let done, let total) = model.phase, total > 1 {
                ProgressView(value: Double(done), total: Double(total)) {
                    Text(done < total ? "Đang gom số liệu, buổi \(done + 1) trên \(total)" : "Đang tính câu trả lời từ \(total) buổi").font(.subheadline)
                }
            } else {
                ProgressView("Đang gom số liệu…").frame(maxWidth: .infinity)
            }
        case .ready(let output):
            Label("File đã sẵn sàng", systemImage: "checkmark.circle.fill").font(.headline)
            Text("\(output.sessions) buổi, \(output.strokes) cú.").font(.subheadline)
            Button("Gửi file") { isSharing = true }.buttonStyle(.primary)
        case .failed(let text):
            Label("Chưa tạo được file", systemImage: "xmark.octagon").font(.headline)
            Text(text).font(.subheadline).foregroundStyle(.secondary)
            Button("Thử lại") { model.start() }.buttonStyle(.primary)
        }
    }

    private var guide: some View {
        Card("Xem trên máy tính") {
            Text("Gửi file sang máy tính bằng AirDrop, hoặc lưu vào Tệp. Trên máy tính, mở trang Tennis Dashboard rồi chọn file này:").font(.subheadline)
            Text(Self.page).font(.subheadline.monospaced()).textSelection(.enabled)
            Text("File chỉ có số liệu của các cú, không có video và tiếng.").font(.subheadline)
            if session != nil {
                Text("File của một buổi không có phần Trả lời, vì phần ấy cần mọi buổi. Muốn có, hãy xuất từ danh sách buổi chơi.")
                    .font(.footnote).foregroundStyle(.secondary)
            }
        }
    }

    private var isRunning: Bool { if case .running = model.phase { return true } else { return false } }

    private var unfinishedNote: String? {
        let count = (app.sessions ?? []).filter { card in
            let state = app.analysis.states[card.id]
            return (session == nil || card.id == session) && state != .done && state != .noVideo
        }.count
        guard count > 0 else { return nil }
        if session != nil { return "Buổi này chưa phân tích xong, nên file chỉ có phần đã xong. Khi xong, hãy xuất lại." }
        let missing = model.output?.withoutStrokes ?? 0
        return "\(count) buổi chưa phân tích xong, nên file chỉ có phần đã xong của các buổi ấy."
            + (missing > 0 ? " \(missing) buổi chưa tìm cú nên chưa có trong file." : "") + " Khi xong, hãy xuất lại."
    }
}
