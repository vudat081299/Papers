import Foundation

/// Right after Stop: is the recording whole, and what happens to it next.
struct FinishedState: Equatable, Sendable {
    enum Progress: Equatable, Sendable { case done, active, waiting, failed }

    struct Step: Equatable, Identifiable, Sendable {
        let title: String
        let detail: String
        let progress: Progress
        var id: String { title }
    }

    var hasFilmed = true
    /// Length of the main film.
    var seconds: Double?
    /// What the player should know about the film.
    var note: String?
    var hasWatch = true
    var isWatchRecording = false
    /// The player can go on with it, see `ReopenRule`.
    var canReopen = false
    var trial: PlayedTrial?
    var analysis: AnalysisState?

    var title: String {
        guard hasFilmed else { return "Không quay được video" }
        return seconds.map { "Đã lưu \(Format.spokenDuration($0))" } ?? "Đã lưu buổi chơi"
    }

    var steps: [Step] {
        [Step(title: "Video", detail: hasFilmed ? "Đã lưu" : "Không có hình", progress: hasFilmed ? .done : .failed),
         hasWatch ? transfer : nil,
         Step(title: "Phân tích", detail: work.detail, progress: work.progress)].compactMap { $0 }
    }

    var waitsForWatch: Bool { hasWatch && transfer.progress == .active }

    private var transfer: Step {
        guard case .waitingForWatch(let received, let total) = analysis else {
            return Step(title: "Watch", detail: analysis == nil ? "Đang chờ" : "Đã nhận đủ", progress: analysis == nil ? .waiting : .done)
        }
        let detail: String
        if let total { detail = "Đã gửi \(received)/\(total)" } else { detail = received > 0 ? "Đã gửi \(received) phần" : "Chưa gửi" }
        return Step(title: "Watch", detail: detail, progress: .active)
    }

    private var work: (detail: String, progress: Progress) {
        switch analysis {
        case .running(_, let fraction): return (Format.percent(min(1, max(0, fraction))), .active)
        case .queued, .paused: return ("Sắp làm", .waiting)
        case .needsCalibration, .needsWearer, .blocked: return ("Cần bạn giúp", .active)
        case .failed: return ("Gặp lỗi", .failed)
        case .done, .noVideo: return ("Xong", .done)
        case .waitingForWatch, .none: return (hasWatch ? "Chờ Watch" : "Sắp làm", .waiting)
        }
    }
}
