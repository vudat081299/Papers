import SwiftUI
import TennisCore

/// The block being played in a trial. Says which way to play, never how the trial is going.
@MainActor
struct TrialBlockCard: View {
    let model: CaptureModel

    var body: some View {
        if let current = model.blocks.current {
            Card("Lượt \(current.index + 1) trên \(current.trial.order.count)") {
                Text(current.trial.armTitle(current.index)).font(.title2.bold())
                Text(current.trial.way(current.index)).font(.body)
                Text("Đánh \(current.trial.strokesPerBlock) cú.").font(.subheadline).foregroundStyle(.secondary)
                if current.startedAt == nil {
                    Button("Bắt đầu lượt") { model.beginBlock() }.buttonStyle(.primary)
                } else {
                    Button("Xong lượt") { Task { await model.finishBlock() } }.buttonStyle(.primary(.orange))
                }
            }
            .disabled(!model.isRecording)
            Text("Bấm được cả trên Watch.").font(.footnote).foregroundStyle(.secondary)
        }
    }
}
