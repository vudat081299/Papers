import SwiftUI
import TennisCore

@MainActor
struct SessionRow: View {
    let card: SessionCard
    let state: AnalysisState?

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .firstTextBaseline) {
                Text(Format.day(card.date)).font(.headline)
                Spacer()
                Text(Format.time(card.date)).font(.subheadline).foregroundStyle(.secondary)
            }
            if let drill = card.info.drill { Text(drill).font(.subheadline) }
            HStack(spacing: 12) {
                if card.videoSeconds > 0 { Label(Format.spokenDuration(card.videoSeconds), systemImage: "video") }
                if let count = card.strokeCount { Label("\(count) cú", systemImage: "figure.tennis") }
                Label(Format.bytes(card.bytes), systemImage: "internaldrive")
            }
            .font(.footnote)
            .labelStyle(.tight)
            .foregroundStyle(.secondary)
            if let line = status { Label(line.text, systemImage: line.symbol).labelStyle(.tight).font(.footnote.weight(.medium)).foregroundStyle(line.tint) }
        }
        .padding(.vertical, 4)
        .accessibilityElement(children: .combine)
    }

    private var status: (text: String, symbol: String, tint: Color)? {
        switch state {
        case .waitingForWatch(let received, let total):
            return ("Đang chờ file từ Watch" + (total.map { " (\(received)/\($0))" } ?? ""), "applewatch", .orange)
        case .queued: return ("Chờ phân tích", "clock", .secondary)
        case .running(let step, let fraction): return ("\(step.title) · \(Format.percent(fraction))", "wand.and.stars", .accentColor)
        case .needsCalibration: return ("Chưa đánh dấu vạch sân", "viewfinder", .orange)
        case .needsWearer: return ("Cần bạn chỉ ra mình trong hình", "person.crop.circle.badge.questionmark", .orange)
        case .blocked: return ("Chưa khớp được giờ hai máy", "exclamationmark.triangle", .red)
        case .paused: return ("Đã tạm dừng phân tích", "pause.circle", .secondary)
        case .failed: return ("Phân tích gặp lỗi", "xmark.octagon", .red)
        case .noVideo: return ("Chỉ có dữ liệu Watch", "video.slash", .secondary)
        case .done, .none: return nil
        }
    }
}
