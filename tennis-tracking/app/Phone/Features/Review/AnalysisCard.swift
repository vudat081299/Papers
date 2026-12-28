import SwiftUI

/// One line for the state, one for what it means, and the one thing the player can do about it.
@MainActor
struct AnalysisCard: View {
    struct Actions {
        var start: () -> Void = {}
        var stop: () -> Void = {}
        var skip: () -> Void = {}
        var calibrate: () -> Void = {}
        var pickWearer: ([Double]) -> Void = { _ in }
        var matchClock: () -> Void = {}
        /// `nil` when no other recording could belong to this film.
        var merge: (() -> Void)?
    }

    /// What the words depend on besides the state.
    struct Session: Equatable {
        var hasStrokes = false
        var hasVideo = false
        /// The whole video has been looked at; only questions are left.
        var isLocated = false
        var videoStart = 0.0
    }

    let state: AnalysisState
    var timeLeft: String?
    var session = Session()
    let act: Actions

    var body: some View { Card { content } }

    @ViewBuilder private var content: some View {
        switch state {
        case .waitingForWatch(let received, let total): waiting(received, of: total)
        case .noVideo:
            title("Buổi này chỉ có dữ liệu Watch", "video.slash")
            words("App vẫn tìm được cú đánh, nhưng không có hình và chỗ đứng.")
        case .queued:
            title("Đang chờ phân tích", "clock")
            words("App phân tích từng buổi một, khi app đang mở.")
        case .running(let step, let share): running(step, share)
        case .paused:
            title("Đã tạm dừng phân tích", "pause.circle")
            Button("Làm tiếp", action: act.start).buttonStyle(.primary)
        case .needsCalibration:
            title("Chưa đánh dấu vạch sân", "viewfinder")
            words("Chạm vào các giao điểm vạch trên hình để app tính được chỗ đứng của bạn.")
            Button("Đánh dấu vạch sân", action: act.calibrate).buttonStyle(.primary)
            skip
        case .needsWearer(let times): question(times)
        case .blocked(let text):
            title("Chưa khớp được giờ hai máy", "exclamationmark.triangle.fill", .warning)
            words(text)
            Button("Khớp giờ bằng tay", action: act.matchClock).buttonStyle(.primary)
            Button("Để app thử lại", action: act.start).buttonStyle(.secondary)
            words("Trong lúc chờ, bạn vẫn xem và sửa được từng cú.")
        case .failed(let text):
            title("Phân tích gặp lỗi", "xmark.octagon.fill", .error)
            words(text)
            Button("Thử lại", action: act.start).buttonStyle(.primary)
            if session.hasStrokes, session.hasVideo { skip }
        case .done: EmptyView()
        }
    }

    // MARK: States

    @ViewBuilder private func waiting(_ received: Int, of total: Int?) -> some View {
        title("Đang chờ dữ liệu từ Watch", "applewatch.radiowaves.left.and.right") {
            Text(total.map { "\(received)/\($0)" } ?? (received > 0 ? "\(received) phần" : ""))
        }
        if let total, total > 0 { ProgressView(value: Double(min(received, total)), total: Double(total)).tint(Palette.accent) }
        words("Để hai máy gần nhau và mở app trên Watch. Dữ liệu còn trong Watch tới khi iPhone nhận đủ.")
        if let merge = act.merge { Button("Ghép với bản ghi khác của Watch", action: merge).buttonStyle(.secondary) }
    }

    @ViewBuilder private func running(_ step: AnalysisStep, _ share: Double) -> some View {
        let shown = min(1, max(0, share))
        title(step.title, "wand.and.stars") { Text(Format.percent(shown)).contentTransition(.numericText()) }
        ProgressView(value: shown).tint(Palette.accent)
        HStack(alignment: .firstTextBaseline) {
            words(progress(step))
            Spacer(minLength: Space.s)
            Button("Tạm dừng", action: act.stop).buttonStyle(.text).tightTouch()
        }
    }

    /// Only the last step can say when everything will be ready.
    private func progress(_ step: AnalysisStep) -> String {
        let left = step == AnalysisStep.allCases.last ? timeLeft : nil
        return (left ?? "Bước \(step.rawValue + 1) trên \(AnalysisStep.allCases.count)") + ". Rời app thì tạm dừng, mở lại thì làm tiếp."
    }

    @ViewBuilder private func question(_ times: [Double]) -> some View {
        title("Đâu là bạn?", "person.crop.circle.badge.questionmark")
        words(session.isLocated ? "Còn \(times.count) chỗ app chưa chắc ai là bạn. Tới khi bạn trả lời, vị trí ở đó để trống."
            : "App cần bạn chỉ ra mình một lần, ở phút \(Format.clock((times.first ?? 0) - session.videoStart)). Chỗ nào chưa chắc sau đó sẽ hỏi gộp ở cuối.")
        Button(session.isLocated ? "Trả lời \(times.count) chỗ" : "Chỉ ra tôi") { act.pickWearer(times) }.buttonStyle(.primary)
        skip
    }

    // MARK: Parts

    private func title<Value: View>(_ text: String, _ symbol: String, _ severity: Severity = .info, @ViewBuilder value: () -> Value) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.s) {
            Image(systemName: symbol).foregroundStyle(severity.ink).accessibilityHidden(true)
            Text(text)
            Spacer(minLength: Space.s)
            value().monospacedDigit()
        }
        .font(.headline)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }

    private func title(_ text: String, _ symbol: String, _ severity: Severity = .info) -> some View { title(text, symbol, severity) { EmptyView() } }

    private func words(_ text: String) -> some View { Text(text).font(.subheadline).foregroundStyle(Palette.faint) }

    private var skip: some View { Button("Bỏ qua vị trí", action: act.skip).buttonStyle(.text).tightTouch().frame(maxWidth: .infinity) }
}

extension AnalysisCard.Session {
    init(_ bundle: SessionBundle?) {
        self.init(hasStrokes: bundle?.strokes != nil, hasVideo: bundle?.hasVideo == true, isLocated: bundle?.work.positionsDone == true,
                  videoStart: bundle?.videoStart ?? 0)
    }
}
