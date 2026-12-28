import SwiftUI

/// What a session is waiting for, in a few words. `nil` when nothing.
struct SessionStatus: Equatable {
    let severity: Severity
    let text: String
    let symbol: String

    init?(_ state: AnalysisState?) {
        switch state {
        case .waitingForWatch(let received, let total):
            self.init(.warning, "Chờ Watch" + (total.map { " \(received)/\($0)" } ?? ""), "applewatch.radiowaves.left.and.right")
        case .queued: self.init(.info, "Chờ phân tích", "clock")
        case .running(_, let fraction): self.init(.info, "Đang phân tích \(Format.percent(fraction))", "wand.and.stars")
        case .needsCalibration: self.init(.warning, "Chưa đánh dấu vạch sân", "viewfinder")
        case .needsWearer: self.init(.warning, "Đâu là bạn?", "person.crop.circle.badge.questionmark")
        case .blocked: self.init(.error, "Chưa khớp giờ hai máy", "clock.badge.exclamationmark")
        case .paused: self.init(.info, "Đã tạm dừng phân tích", "pause.circle")
        case .failed: self.init(.error, "Phân tích gặp lỗi", "xmark.octagon")
        case .noVideo, .done, .none: return nil
        }
    }

    private init(_ severity: Severity, _ text: String, _ symbol: String) {
        self.severity = severity
        self.text = text
        self.symbol = symbol
    }
}

extension StatusPill {
    init(_ status: SessionStatus) { self.init(severity: status.severity, text: status.text, symbol: status.symbol) }
}
