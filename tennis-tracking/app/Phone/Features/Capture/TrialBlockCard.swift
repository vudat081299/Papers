import SwiftUI
import TennisCore

/// The block being played in a trial. Says which way to play, never how the trial is going.
@MainActor
struct TrialBlockCard: View {
    let block: BlockCue
    let act: (CaptureAction) -> Void

    var body: some View {
        Card {
            Text("Lượt \(block.number)/\(block.total) · \(block.strokes) cú").font(.subheadline.monospacedDigit()).foregroundStyle(Palette.faint)
            VStack(alignment: .leading, spacing: 2) {
                Text(block.title).font(.title2.bold())
                Text(block.way).font(.subheadline)
            }
            Button(block.isRunning ? "Xong lượt" : "Bắt đầu lượt") { act(block.isRunning ? .finishBlock : .beginBlock) }.buttonStyle(.field)
            Text("Bấm được cả trên Watch.").font(.footnote).foregroundStyle(Palette.faint)
        }
    }
}
