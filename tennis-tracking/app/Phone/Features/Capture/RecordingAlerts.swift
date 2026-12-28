import SwiftUI
import TennisCore

/// What the player must not miss. Lies over the picture, so no scrolling can hide it.
@MainActor
struct RecordingAlerts: View {
    let model: CaptureModel

    var body: some View {
        VStack(spacing: 8) {
            if let pause = model.pause {
                box(.red, "video.slash.fill", "CAMERA ĐANG DỪNG", "Lý do: \(pause.reason). \(pause.advice)")
            }
            switch model.watch {
            case .notRecording(let text):
                box(.red, "applewatch.slash", model.watchHasRecorded ? "WATCH ĐÃ NGỪNG GHI" : "WATCH CHƯA GHI",
                    text + " Không có Watch thì buổi này không có số liệu cú đánh.", retries: true)
            case .lost:
                box(.orange, "applewatch.slash", "MẤT LIÊN LẠC VỚI WATCH",
                    "Không biết Watch còn ghi không. Xem màn hình Watch, hoặc lại gần iPhone để kiểm tra.")
            case .recording, .separate: EmptyView()
            }
        }
    }

    private func box(_ color: Color, _ symbol: String, _ title: String, _ text: String, retries: Bool = false) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Label(title, systemImage: symbol).font(.title3.bold())
            Text(text).font(.subheadline)
            if retries {
                Button(model.isCallingWatch ? "Đang gọi Watch…" : "Thử lại") { Task { await model.retryWatch() } }
                    .buttonStyle(.borderedProminent)
                    .tint(.white)
                    .foregroundStyle(.red)
                    .disabled(model.isCallingWatch)
            }
        }
        .foregroundStyle(.white)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(12)
        .background(color, in: RoundedRectangle(cornerRadius: 12))
    }
}
