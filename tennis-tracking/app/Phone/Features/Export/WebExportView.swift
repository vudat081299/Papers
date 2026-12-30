import SwiftUI
import TennisCore

/// Makes the file at once and opens the share sheet when it is ready. `session` is `nil` for every session.
@MainActor
struct WebExportView: View {
    private let app: AppModel
    private let session: String?
    @State private var model: WebExportModel
    @State private var isSharing = false
    @Environment(\.dismiss) private var dismiss

    init(app: AppModel, session: String? = nil) {
        self.app = app
        self.session = session
        _model = State(initialValue: WebExportModel(exporter: WebExporter(repository: app.repository, trials: app.trials, hrMax: app.settings.heartMax), session: session))
    }

    var body: some View {
        NavigationStack {
            WebExportPage(phase: model.phase, isWholeCollection: session == nil, unfinishedNote: unfinishedNote, onSend: { isSharing = true }, onRetry: { model.start() })
                .nightNavigation("Xuất cho máy tính")
            .toolbar {
                ToolbarItem(placement: .topBarLeading) { Button(isRunning ? "Huỷ" : "Đóng") { dismiss() }.tint(Palette.onNight) }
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
