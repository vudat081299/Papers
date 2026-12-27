import SwiftUI
import TennisCore

/// Right after Stop: is the recording whole, and what happens next.
@MainActor
struct FinishedView: View {
    let app: AppModel
    let sessionID: String
    let onOpen: (String) -> Void
    let onNext: () -> Void
    @State private var work: SessionWork?

    var body: some View {
        ScrollView {
            VStack(spacing: 20) {
                Image(systemName: "checkmark.circle.fill").font(.system(size: 64)).foregroundStyle(.green).accessibilityHidden(true)
                Text("Đã lưu buổi chơi").font(.title.bold())
                if let reason = work?.stopReason { Notice(level: .warning, text: reason) }
                Card("Tiếp theo") {
                    Label("Bấm Stop trên Watch nếu Watch vẫn đang ghi.", systemImage: "applewatch")
                    Label("Để hai máy gần nhau. Watch gửi dữ liệu sang, có thể mất vài phút.", systemImage: "arrow.triangle.2.circlepath")
                    Label("App tự phân tích khi nhận đủ. Bạn mở lại lúc nào cũng được.", systemImage: "wand.and.stars")
                }
                .font(.subheadline)
                WatchStatusLabel(link: app.link)
                Button("Mở buổi này") { onOpen(openID) }.buttonStyle(.primary)
                Button("Quay buổi khác", action: onNext).frame(minHeight: Theme.minTouch)
            }
            .padding(24)
            .frame(maxWidth: 560)
            .frame(maxWidth: .infinity)
        }
        .background(Color(.systemGroupedBackground))
        .task {
            work = await app.repository.work(sessionID)
        }
    }

    /// The recording may just have been joined with the one the Watch started alone.
    private var openID: String {
        if app.sessions?.contains(where: { $0.id == sessionID }) == true { return sessionID }
        return work?.watchSessionID ?? sessionID
    }
}
