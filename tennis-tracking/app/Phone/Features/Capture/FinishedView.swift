import SwiftUI
import TennisCore

/// Right after Stop: is the recording whole, and what happens next.
@MainActor
struct FinishedView: View {
    let app: AppModel
    let sessionID: String
    let hasFilmed: Bool
    let onOpen: (String) -> Void
    let onNext: () -> Void
    let onStopWatch: () async -> Void
    @State private var work: SessionWork?

    var body: some View {
        ScrollView {
            VStack(spacing: 20) {
                Image(systemName: hasFilmed ? "checkmark.circle.fill" : "video.slash.fill").font(.system(size: 64))
                    .foregroundStyle(hasFilmed ? .green : .red).accessibilityHidden(true)
                Text(hasFilmed ? "Đã lưu buổi chơi" : "Không quay được video").font(.title.bold())
                if let reason = work?.stopReason { Notice(level: .warning, text: reason) }
                // Ticks, because a Watch that falls silent must not be shown as recording.
                TimelineView(.periodic(from: .now, by: 3)) { _ in
                    if watchRecords {
                        Card("Watch vẫn đang ghi") {
                            Text("Muốn quay tiếp buổi này, bấm Quay tiếp rồi bấm Start. Chơi xong thì dừng Watch.").font(.subheadline)
                            Button("Dừng Watch") { Task { await onStopWatch() } }.buttonStyle(.primary(.red))
                        }
                    }
                }
                Card("Tiếp theo") {
                    Label("Nhìn Watch: nếu Watch vẫn đang ghi thì bấm Stop trên Watch.", systemImage: "applewatch")
                    Label("Để hai máy gần nhau. Watch gửi dữ liệu sang, có thể mất vài phút.", systemImage: "arrow.triangle.2.circlepath")
                    Label("App tự phân tích khi nhận đủ. Bạn mở lại lúc nào cũng được.", systemImage: "wand.and.stars")
                }
                .font(.subheadline)
                WatchStatusLabel(link: app.link)
                Button("Mở buổi này") { onOpen(openID) }.buttonStyle(.primary)
                Button(watchRecords ? "Quay tiếp" : "Quay buổi khác", action: onNext).frame(minHeight: Theme.minTouch)
            }
            .padding(24)
            .frame(maxWidth: 560)
            .frame(maxWidth: .infinity)
        }
        .background(Color(.systemGroupedBackground))
        .task {
            work = try? await app.repository.work(sessionID)
        }
    }

    private var watchRecords: Bool { app.link.isFresh() && app.link.status?.state == .recording }

    /// The recording may just have been joined with the one the Watch started alone.
    private var openID: String {
        if app.sessions?.contains(where: { $0.id == sessionID }) == true { return sessionID }
        return work?.watchSessionID ?? sessionID
    }
}
