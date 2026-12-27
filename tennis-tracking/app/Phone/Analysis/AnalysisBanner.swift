import SwiftUI
import TennisCore

/// Where the analysis stands and the one thing the player can do about it.
@MainActor
struct AnalysisBanner: View {
    let model: ReviewModel
    let onCalibrate: () -> Void
    let onPickWearer: (Double) -> Void
    let onMerge: (() -> Void)?
    @State private var asksToSkip = false

    var body: some View {
        if let state = model.state, state != .done {
            Card {
                content(state)
            }
            .confirmationDialog("Bỏ qua vị trí?", isPresented: $asksToSkip, titleVisibility: .visible) {
                Button("Bỏ qua cho buổi này") { Task { await model.skipPositions() } }
            } message: {
                Text("Bạn vẫn xem được mọi cú, nhưng sẽ không có bản đồ sân và tốc độ chạy cho phần còn lại.")
            }
        }
    }

    @ViewBuilder private func content(_ state: AnalysisState) -> some View {
        switch state {
        case .waitingForWatch(let received, let total):
            title("Đang chờ file từ Watch", "applewatch.radiowaves.left.and.right")
            if let total, total > 0 {
                ProgressView(value: Double(min(received, total)), total: Double(total)) { Text("\(received) trên \(total) phần").font(.subheadline) }
            } else if received > 0 {
                Text("Đã nhận \(received) phần.").font(.subheadline)
            }
            Text("Để hai máy gần nhau và mở app trên Watch. Dữ liệu vẫn còn trong Watch cho tới khi iPhone nhận đủ.").font(.subheadline).foregroundStyle(.secondary)
            if let onMerge { Button("Ghép với bản ghi khác của Watch", action: onMerge).frame(minHeight: Theme.minTouch) }
        case .noVideo:
            title("Buổi này chỉ có dữ liệu Watch", "video.slash")
            Text("App vẫn tìm được cú đánh, nhưng không có hình và chỗ đứng.").font(.subheadline).foregroundStyle(.secondary)
        case .queued:
            title("Đang xếp hàng phân tích", "clock")
            ProgressView().frame(maxWidth: .infinity)
        case .running(let step, let fraction):
            title(step.title, "wand.and.stars")
            ProgressView(value: min(1, max(0, fraction))) {
                Text("Bước \(step.rawValue + 1) trên \(AnalysisStep.allCases.count) · \(Format.percent(fraction))").font(.subheadline)
            }
            Text(step == .locate ? "Bạn xem các cú được rồi. Hãy để app mở; đóng app thì lần sau làm tiếp từ chỗ dừng." : "Hãy để app mở trong lúc này.")
                .font(.subheadline).foregroundStyle(.secondary)
            Button("Tạm dừng", systemImage: "pause") { model.app.analysis.stop(model.sessionID) }.frame(minHeight: Theme.minTouch)
        case .paused:
            title("Đã tạm dừng phân tích", "pause.circle")
            Button("Làm tiếp") { model.app.analysis.start(model.sessionID) }.buttonStyle(.primary)
        case .needsCalibration:
            title("Cần hiệu chuẩn sân", "viewfinder")
            Text("Chạm vào các giao điểm vạch trên hình để app tính được chỗ đứng của bạn.").font(.subheadline).foregroundStyle(.secondary)
            Button("Hiệu chuẩn trên video", action: onCalibrate).buttonStyle(.primary)
            skip
        case .needsWearer(let time):
            title("Đâu là bạn?", "person.crop.circle.badge.questionmark")
            Text("App cần bạn chạm vào người đeo Watch ở phút \(Format.clock(time - model.videoStart)).").font(.subheadline).foregroundStyle(.secondary)
            Button("Chỉ ra tôi") { onPickWearer(time) }.buttonStyle(.primary)
            skip
        case .blocked(let text):
            title("Chưa khớp được giờ hai máy", "exclamationmark.triangle")
            Text(text).font(.subheadline).foregroundStyle(.secondary)
            Text("Lần sau: đứng cách iPhone dưới 2 m, vỗ ba cái ở đầu và cuối buổi.").font(.subheadline).foregroundStyle(.secondary)
            Button("Thử khớp lại") { model.app.analysis.start(model.sessionID) }.buttonStyle(.primary)
        case .failed(let text):
            title("Phân tích gặp lỗi", "xmark.octagon")
            Text(text).font(.subheadline).foregroundStyle(.secondary)
            Button("Thử lại") { model.app.analysis.start(model.sessionID) }.buttonStyle(.primary)
        case .done:
            EmptyView()
        }
    }

    private func title(_ text: String, _ symbol: String) -> some View {
        Label(text, systemImage: symbol).font(.headline).accessibilityAddTraits(.isHeader)
    }

    private var skip: some View {
        Button("Bỏ qua vị trí") { asksToSkip = true }.frame(maxWidth: .infinity, minHeight: Theme.minTouch)
    }
}
