import SwiftUI

/// Right after Stop. One way on; the rest happens by itself.
@MainActor
struct FinishedView: View {
    let state: FinishedState
    let onOpen: () -> Void
    let onStopWatch: () -> Void
    let onNext: () -> Void
    let onReopen: () -> Void

    var body: some View {
        WordsAndButtons { story } buttons: { buttons }.nightPage()
    }

    private var story: some View {
        VStack(alignment: .leading, spacing: Space.l) {
            Text(state.title).bigTitle()
            if let note = state.note { Notice(.warning, text: note) }
            if state.isWatchRecording {
                Notice(.warning, title: "Watch vẫn đang ghi", text: state.canReopen ? "Còn chơi thì bấm Ghi tiếp buổi này. Chơi xong thì dừng Watch." : "Chơi xong thì dừng Watch.")
            }
            VStack(alignment: .leading, spacing: Space.m) {
                ForEach(state.steps) { FinishedStep(step: $0) }
            }
            if state.waitsForWatch { Text("Để hai máy gần nhau và mở app trên Watch.").font(.subheadline) }
            if let trial = state.trial, let text = trial.text {
                TwoLines(trial.name, text, ink: Palette.onNightFaint).accessibilityElement(children: .combine)
            }
            Text("Phân tích chỉ chạy khi app đang mở.").smallPrint(Palette.onNightFaint)
        }
    }

    @ViewBuilder private var buttons: some View {
        // While the Watch still records, the player ends that or goes on; looking at the session can wait.
        if state.isWatchRecording {
            Button("Dừng Watch", action: onStopWatch).buttonStyle(.field)
        } else {
            Button("Mở buổi này", action: onOpen).buttonStyle(.field)
        }
        if state.canReopen { film("Ghi tiếp buổi này", onReopen) }
        if state.isWatchRecording { Button("Mở buổi này", action: onOpen).buttonStyle(.fieldGlass) }
        // As long as the Watch records this one, there is no other.
        if !state.canReopen || !state.isWatchRecording { film("Quay buổi khác", onNext) }
    }

    private func film(_ title: String, _ action: @escaping () -> Void) -> some View {
        Button(action: action) { RecordLabel(title) }.buttonStyle(.fieldGlass)
    }
}

/// Saved, sent, analysed: how far each is.
@MainActor
private struct FinishedStep: View {
    let step: FinishedState.Step
    /// One frame for every mark, so the words next to them stay on one line.
    @ScaledMetric(relativeTo: .title2) private var markSide: CGFloat = 28

    var body: some View {
        HStack(alignment: .top, spacing: Space.m) {
            mark.frame(width: markSide, height: markSide)
            TwoLines(step.title, step.detail, ink: Palette.onNightFaint).monospacedDigit().contentTransition(.numericText())
        }
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder private var mark: some View {
        switch step.progress {
        case .done: Image(systemName: "checkmark.circle.fill").font(.title2).foregroundStyle(Palette.nightJade).accessibilityHidden(true)
        case .active: ProgressView()
        case .waiting: Image(systemName: "circle.dotted").font(.title2).foregroundStyle(Palette.onNightFaint).accessibilityHidden(true)
        case .failed: Image(systemName: "xmark.circle.fill").font(.title2).foregroundStyle(Palette.nightCoral).accessibilityHidden(true)
        }
    }
}
