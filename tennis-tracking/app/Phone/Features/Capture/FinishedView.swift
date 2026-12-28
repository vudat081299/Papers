import SwiftUI
import TennisCore

/// Right after Stop: is the recording whole, and what happens next.
@MainActor
struct FinishedView: View {
    let model: CaptureModel
    let finished: CaptureModel.Finished
    let onOpen: (String) -> Void

    var body: some View {
        ScrollView {
            VStack(spacing: 20) {
                Image(systemName: finished.hasFilmed ? "checkmark.circle.fill" : "video.slash.fill").font(.system(size: 64))
                    .foregroundStyle(finished.hasFilmed ? .green : .red).accessibilityHidden(true)
                Text(finished.hasFilmed ? "Đã lưu buổi chơi" : "Không quay được video").font(.title.bold())
                if let reason = finished.note { Notice(level: .warning, text: reason) }
                // Ticks, because a Watch that falls silent must not be shown as recording.
                TimelineView(.periodic(from: .now, by: 3)) { _ in
                    if isWatchRecording {
                        Card("Watch vẫn đang ghi") {
                            Text("Muốn quay tiếp buổi này, bấm Quay tiếp rồi bấm Start. Chơi xong thì dừng Watch.").font(.subheadline)
                            Button("Dừng Watch") { Task { await model.stopWatch() } }.buttonStyle(.primary(.red))
                        }
                    }
                }
                Card("Tiếp theo") {
                    Label("Nhìn Watch: nếu Watch vẫn đang ghi thì bấm Stop trên Watch.", systemImage: "applewatch")
                    Label("Để hai máy gần nhau. Watch gửi dữ liệu sang, có thể mất vài phút.", systemImage: "arrow.triangle.2.circlepath")
                    Label("App tự phân tích khi nhận đủ. Bạn mở lại lúc nào cũng được.", systemImage: "wand.and.stars")
                }
                .font(.subheadline)
                WatchStatusLabel(link: model.app.link)
                Button("Mở buổi này") { onOpen(model.currentID(of: finished)) }.buttonStyle(.primary)
                Button(isWatchRecording ? "Quay tiếp" : "Quay buổi khác", action: next).frame(minHeight: Theme.minTouch)
            }
            .padding(24)
            .frame(maxWidth: 560)
            .frame(maxWidth: .infinity)
        }
        .background(Color(.systemGroupedBackground))
    }

    private var isWatchRecording: Bool { model.app.link.isRecording }

    private func next() { Task { await model.prepareNext() } }
}
