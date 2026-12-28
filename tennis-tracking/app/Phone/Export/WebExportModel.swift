import Foundation
import Observation
import TennisCore

/// One run of the export, from opening the screen to closing it. The file lives as long as the screen.
@MainActor
@Observable
final class WebExportModel {
    enum Phase: Equatable {
        case idle
        case running(done: Int, total: Int)
        case ready(WebExporter.Output)
        case failed(String)
    }

    private(set) var phase = Phase.idle

    @ObservationIgnored private let exporter: WebExporter
    /// `nil`: every session.
    @ObservationIgnored private let session: String?
    @ObservationIgnored private let folder = FileManager.default.temporaryDirectory
        .appendingPathComponent("WebExport-" + UUID().uuidString, isDirectory: true)
    @ObservationIgnored private var task: Task<Void, Never>?
    @ObservationIgnored private var isClosed = false

    init(exporter: WebExporter, session: String?) {
        self.exporter = exporter
        self.session = session
    }

    var output: WebExporter.Output? { if case .ready(let output) = phase { return output } else { return nil } }

    func start() {
        guard task == nil, output == nil else { return }
        isClosed = false
        phase = .running(done: 0, total: 0)
        ScreenAwake.set("export", true)
        let (exporter, session, folder) = (exporter, session, folder)
        // Holds on to the model, so the file is removed even when the screen is long gone.
        task = Task {
            let result: Phase
            do {
                let output = try await exporter.write(only: session, into: folder) { done, total in
                    Task { @MainActor in self.show(done, total) }
                }
                result = .ready(output)
            } catch is CancellationError {
                result = .idle
            } catch {
                result = .failed(Self.message(error))
            }
            self.finish(result)
        }
    }

    /// Stops a run and removes the file.
    func close() {
        isClosed = true
        if let task { task.cancel() } else { removeFile() }
    }

    private func show(_ done: Int, _ total: Int) {
        // Reports may arrive out of order, and after the end.
        guard case .running(let old, _) = phase, done >= old else { return }
        phase = .running(done: done, total: total)
    }

    private func finish(_ result: Phase) {
        task = nil
        ScreenAwake.set("export", false)
        phase = result
        if isClosed { removeFile() }
    }

    private func removeFile() {
        try? FileManager.default.removeItem(at: folder)
        phase = .idle
    }

    nonisolated static func message(_ error: Error) -> String {
        if isDiskFull(error) {
            return "iPhone hết bộ nhớ nên chưa tạo được file. Hãy xoá bớt buổi cũ, ảnh hay video rồi thử lại. Dữ liệu các buổi vẫn còn nguyên."
        }
        switch error as? WebExporter.Failure {
        case .noStrokes: return "Chưa có buổi nào tìm xong cú đánh, nên chưa có số liệu để xuất."
        case .unreadable: return "Không đọc được số liệu để xuất. Một file trong buổi có thể đã hỏng."
        case nil: return "Chưa tạo được file. Dữ liệu các buổi vẫn còn nguyên; hãy thử lại."
        }
    }
}
