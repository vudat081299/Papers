import SwiftUI
import TennisCore

/// Find a missed stroke on the full video and add it.
@MainActor
struct AddStrokeView: View {
    let model: ReviewModel
    let url: URL
    @State private var clip: ClipPlayer?
    @State private var kind: StrokeKind = .forehand
    @State private var added = 0
    @State private var curve: [CurvePoint] = []
    @Environment(\.dismiss) private var dismiss

    private var duration: Double { model.bundle?.videoDuration ?? 0 }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    if let clip {
                        ClipPlayerView(clip: clip)
                        VStack(spacing: 12) {
                            ScrubBar(clip: clip, duration: duration)
                            SpeedCurve(points: curve, cursor: nil)
                            Text("Dừng hình đúng lúc vung nhanh nhất rồi bấm thêm. Đường trên là tốc độ cổ tay quanh lúc đang xem.")
                                .font(.footnote).foregroundStyle(.secondary)
                            Picker("Loại cú", selection: $kind) {
                                ForEach(StrokeKind.playable, id: \.self) { Text($0.title).tag($0) }
                            }
                            .frame(minHeight: Theme.minTouch)
                            Button("Thêm cú ở đây") {
                                clip.pause()
                                Task { if await model.add(at: model.videoStart + clip.time, kind: kind) { added += 1 } }
                            }
                            .buttonStyle(.primary)
                            if added > 0 { Notice(level: .info, text: "Đã thêm \(added) cú.") }
                        }
                        .padding(.horizontal, 16)
                    }
                }
                .padding(.bottom, 24)
            }
            .navigationTitle("Thêm cú bị sót")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Xong") { dismiss() } } }
        }
        .onAppear {
            let player = ClipPlayer(url: url)
            player.show([0...max(1, duration)], loops: false, autoplay: false)
            clip = player
        }
        .onDisappear { clip?.close() }
        .task(id: Int(((clip?.time ?? 0) * 10).rounded())) {
            guard clip?.isPlaying == false, let time = clip?.time, let sync = model.bundle?.sync, sync.status != .failed else { return }
            // Wait for the finger to rest before reading motion data.
            try? await Task.sleep(for: .milliseconds(150))
            guard !Task.isCancelled else { return }
            curve = await model.curve(around: sync.toWatch(model.videoStart + time))
        }
        .errorAlert("Có lỗi", message: Bindable(model).error)
    }
}
